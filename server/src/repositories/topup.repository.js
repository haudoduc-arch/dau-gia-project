/**
 * Đọc/ghi PostgreSQL cho yêu cầu nạp VNPAY Sandbox và kết quả xác minh từ cổng; giữ kiểm tra phụ
 * thuộc dữ liệu ở tầng DB.
 */
import { createHash, randomUUID } from "node:crypto";
import { pool, one, transaction, notify } from "../config/database.js";
import { fail } from "../utils/domain-error.js";
import { checkout, canonical } from "../payments/vnpay.js";

export const expireTopups = () =>
  pool.query(
    "UPDATE wallet_topups SET status='EXPIRED',updated_at=now() WHERE status='PENDING' AND expires_at<=now()",
  );
/**
 * Tạo yêu cầu nạp và URL đã ký; cùng requestKey trả yêu cầu cũ, chưa làm tăng số dư.
 */
export async function createOnlineTopup(userId, input, ip, config) {
  return transaction(async (db) => {
    await db.query("SELECT user_id FROM wallets WHERE user_id=$1 FOR UPDATE", [userId]);
    const old = await one(db, "SELECT * FROM wallet_topups WHERE user_id=$1 AND request_key=$2", [
      userId,
      input.requestKey,
    ]);
    if (old) {
      if (old.amount !== input.amount) fail(409, "Mã yêu cầu đã dùng cho số tiền khác.");
      return old;
    }
    const id = randomUUID(),
      createdAt = new Date(),
      expiresAt = new Date(createdAt.getTime() + 15 * 60000);
    const link = checkout({ id, amount: input.amount, createdAt, expiresAt, ip }, config);
    return one(
      db,
      "INSERT INTO wallet_topups(id,user_id,amount,request_key,merchant_ref,checkout_url,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
      [id, userId, input.amount, input.requestKey, link.merchantRef, link.checkoutUrl, expiresAt],
    );
  });
}
export async function findTopups(userId) {
  await expireTopups();
  return (
    await pool.query(
      "SELECT * FROM wallet_topups WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100",
      [userId],
    )
  ).rows;
}
export async function findOwnedTopup(id, user) {
  await expireTopups();
  const value = await one(
    pool,
    "SELECT * FROM wallet_topups WHERE id=$1 AND (user_id=$2 OR $3=true)",
    [id, user.id, user.role === "ADMIN"],
  );
  if (!value) fail(404, "Không tìm thấy yêu cầu nạp tiền.");
  return value;
}
export const findByMerchantRef = (ref) =>
  one(pool, "SELECT id FROM wallet_topups WHERE merchant_ref=$1", [ref]);
/**
 * Chỉ nhận tham số đã xác minh; khóa yêu cầu nạp và cộng ví một lần, kể cả IPN gửi lặp hoặc đến
 * muộn.
 */
export async function processVerifiedIpn(params) {
  return transaction(async (db) => {
    // Service đã kiểm chữ ký/merchant. Khóa yêu cầu nạp để IPN lặp không cùng cộng một khoản tiền.
    const topup = await one(db, "SELECT * FROM wallet_topups WHERE merchant_ref=$1 FOR UPDATE", [
      params.vnp_TxnRef,
    ]);
    if (!topup) return { RspCode: "01", Message: "Order not found" };
    if (
      !/^\d+$/.test(params.vnp_Amount || "") ||
      BigInt(params.vnp_Amount) !== BigInt(topup.amount) * 100n
    )
      return { RspCode: "04", Message: "Invalid amount" };
    const success = params.vnp_ResponseCode === "00" && params.vnp_TransactionStatus === "00";
    if (success && !/^[1-9]\d{0,99}$/.test(params.vnp_TransactionNo || ""))
      return { RspCode: "99", Message: "Invalid transaction number" };
    const eventKey = createHash("sha256").update(canonical(params)).digest("hex");
    const payload = { ...params };
    delete payload.vnp_SecureHash;
    await db.query(
      "INSERT INTO wallet_topup_events(topup_id,event_key,response_code,payload) VALUES($1,$2,$3,$4) ON CONFLICT(topup_id,event_key) DO NOTHING",
      [topup.id, eventKey, params.vnp_ResponseCode || "99", JSON.stringify(payload)],
    );
    if (topup.status === "SUCCESS") return { RspCode: "02", Message: "Order already confirmed" };
    if (!success) {
      await db.query(
        "UPDATE wallet_topups SET status=$2,response_code=$3,bank_code=$4,updated_at=now() WHERE id=$1",
        [
          topup.id,
          params.vnp_ResponseCode === "24" ? "CANCELLED" : "FAILED",
          params.vnp_ResponseCode || "99",
          params.vnp_BankCode || null,
        ],
      );
      return { RspCode: "00", Message: "Confirm success" };
    }
    const other = await one(
      db,
      "SELECT id FROM wallet_topups WHERE provider_transaction_id=$1 AND id<>$2",
      [params.vnp_TransactionNo, topup.id],
    );
    if (other) return { RspCode: "99", Message: "Transaction number already used" };
    // IPN hợp lệ đến muộn vẫn xác nhận khoản đã trả; hạn mở cổng không chứng minh chưa thanh toán.
    await db.query("UPDATE wallets SET balance=balance+$2,updated_at=now() WHERE user_id=$1", [
      topup.user_id,
      topup.amount,
    ]);
    await db.query(
      "INSERT INTO wallet_transactions(user_id,kind,amount,request_key,topup_id) VALUES($1,'TOPUP',$2,gen_random_uuid(),$3)",
      [topup.user_id, topup.amount, topup.id],
    );
    await db.query(
      "UPDATE wallet_topups SET status='SUCCESS',provider_transaction_id=$2,response_code='00',bank_code=$3,paid_at=now(),updated_at=now() WHERE id=$1",
      [topup.id, params.vnp_TransactionNo, params.vnp_BankCode || null],
    );
    await notify(
      db,
      topup.user_id,
      "TOPUP",
      "Nạp ví VNPAY Sandbox thành công",
      `Ví được cộng ${topup.amount} VND từ giao dịch thử nghiệm đã được xác minh.`,
      { topupId: topup.id },
    );
    return { RspCode: "00", Message: "Confirm success" };
  });
}
export const findAdminTopups = async () => {
  await expireTopups();
  return (
    await pool.query(
      "SELECT t.id,t.user_id,t.provider,t.amount,t.status,t.merchant_ref,t.provider_transaction_id,t.bank_code,t.response_code,t.created_at,t.paid_at,t.expires_at,u.email,u.full_name FROM wallet_topups t JOIN users u ON u.id=t.user_id ORDER BY t.created_at DESC LIMIT 200",
    )
  ).rows;
};
