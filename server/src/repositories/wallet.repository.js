/**
 * Đọc/ghi PostgreSQL cho số dư khả dụng, tiền giữ cọc và sổ giao dịch ví; giữ kiểm tra phụ thuộc
 * dữ liệu ở tầng DB.
 */
import { pool, one, transaction, notify } from "../config/database.js";
import { fail } from "../utils/domain-error.js";
import { selectAuction } from "./catalog.repository.js";

export const findWallet = async (userId) => ({
  ...(await one(pool, "SELECT * FROM wallets WHERE user_id=$1", [userId])),
  ...(await one(
    pool,
    "SELECT coalesce(sum(total_amount) FILTER(WHERE buyer_id=$1),0) AS purchase_held,coalesce(sum(seller_net_amount) FILTER(WHERE seller_id=$1),0) AS sales_pending,coalesce(sum(platform_fee_amount) FILTER(WHERE seller_id=$1),0) AS sales_pending_fees FROM orders WHERE funds_status='HELD' AND (buyer_id=$1 OR seller_id=$1)",
    [userId],
  )),
  transactions: (
    await pool.query(
      "SELECT t.*,p.provider FROM wallet_transactions t LEFT JOIN wallet_topups p ON p.id=t.topup_id WHERE t.user_id=$1 ORDER BY t.created_at DESC LIMIT 100",
      [userId],
    )
  ).rows,
});
export const findDeposits = (userId) =>
  pool
    .query(
      `SELECT d.*,p.name,a.status AS auction_status,a.end_time FROM deposits d JOIN auctions a ON a.id=d.auction_id JOIN products p ON p.id=a.product_id WHERE d.user_id=$1 ORDER BY d.created_at DESC LIMIT 100`,
      [userId],
    )
    .then((r) => r.rows);
export const findParticipations = (userId) =>
  pool
    .query(
      `${selectAuction} JOIN deposits d ON d.auction_id=a.id WHERE d.user_id=$1 ORDER BY a.end_time DESC LIMIT 100`,
      [userId],
    )
    .then((r) => r.rows);
export const insertDemoTopup = (userId, input) =>
  transaction(async (db) => {
    await db.query("SELECT user_id FROM wallets WHERE user_id=$1 FOR UPDATE", [userId]);
    const previous = await one(db, "SELECT * FROM wallet_transactions WHERE request_key=$1", [
      input.requestKey,
    ]);
    if (previous) {
      if (
        previous.user_id !== userId ||
        previous.kind !== "TOPUP" ||
        previous.amount !== input.amount
      )
        fail(409, "Mã yêu cầu đã dùng.");
      return previous;
    }
    await db.query("UPDATE wallets SET balance=balance+$2,updated_at=now() WHERE user_id=$1", [
      userId,
      input.amount,
    ]);
    await notify(
      db,
      userId,
      "TOPUP",
      "Nạp tiền thành công",
      `Ví được cộng ${input.amount} VND tiền demo.`,
      { amount: input.amount },
    );
    return one(
      db,
      "INSERT INTO wallet_transactions(user_id,kind,amount,request_key) VALUES($1,'TOPUP',$2,$3) RETURNING *",
      [userId, input.amount, input.requestKey],
    );
  });
