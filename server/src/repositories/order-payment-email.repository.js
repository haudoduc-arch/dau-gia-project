/** Vé thanh toán gắn người mua/đơn/email/số tiền; chỉ băm vé, khóa đơn trước mọi thay đổi. */
import { randomBytes } from "node:crypto";
import { one, transaction, pool } from "../config/database.js";
import { tokenHash } from "../utils/password.js";
import { fail } from "../utils/domain-error.js";

export async function payableOrder(db, orderId, userId) {
  const order = await one(
    db,
    "SELECT *,payment_deadline>clock_timestamp() AS payable FROM orders WHERE id=$1 AND buyer_id=$2 FOR UPDATE",
    [orderId, userId],
  );
  if (!order) fail(404, "Không tìm thấy đơn mua của bạn.");
  if (order.status !== "PENDING_PAYMENT" || !order.payable)
    fail(409, "Đơn đã thanh toán hoặc quá hạn.");
  return order;
}
export async function paymentBuyer(db, userId) {
  const user = await one(db, "SELECT * FROM users WHERE id=$1 FOR NO KEY UPDATE", [userId]);
  if (
    !user ||
    user.status !== "ACTIVE" ||
    !user.email_verified_at ||
    (user.role !== "ADMIN" && !user.verified)
  )
    fail(403, "Cần xác thực email và được admin duyệt trước khi thanh toán.");
  return user;
}
export async function reservePaymentEmail(orderId, userId) {
  return transaction(async (db) => {
    const order = await payableOrder(db, orderId, userId);
    const user = await paymentBuyer(db, userId);
    const counts = await one(
      db,
      `SELECT count(*)::int AS recent,count(*) FILTER(WHERE created_at>clock_timestamp()-interval '60 seconds')::int AS cooldown FROM order_payment_confirmations WHERE user_id=$1 AND created_at>clock_timestamp()-interval '15 minutes'`,
      [userId],
    );
    if (counts.cooldown || counts.recent >= 5)
      fail(
        429,
        counts.cooldown
          ? "Vui lòng đợi 60 giây trước khi gửi lại email."
          : "Đã gửi 5 email trong 15 phút. Vui lòng thử lại sau.",
      );
    const token = randomBytes(32).toString("hex");
    await db.query(
      "UPDATE order_payment_confirmations SET consumed_at=now() WHERE order_id=$1 AND consumed_at IS NULL",
      [orderId],
    );
    const ticket = await one(
      db,
      `INSERT INTO order_payment_confirmations(order_id,user_id,token_hash,email,amount,expires_at) VALUES($1,$2,$3,$4,$5,least(clock_timestamp()+interval '10 minutes',$6::timestamptz)) RETURNING id,expires_at`,
      [orderId, userId, tokenHash(token), user.email, order.total_amount, order.payment_deadline],
    );
    return { ...ticket, token, email: user.email };
  });
}

/** Dùng trong transaction đã khóa đơn; không chấp nhận vé khác đơn, số tiền, email hoặc đã thu hồi. */
export async function paymentTicket(db, order, user, token, requireVerified = false) {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token))
    fail(403, "Hãy xác nhận link email của đơn này trước khi thanh toán.");
  const ticket = await one(
    db,
    `SELECT * FROM order_payment_confirmations WHERE token_hash=$1 AND order_id=$2 AND user_id=$3 AND email=$4 AND amount=$5 AND consumed_at IS NULL AND sent_at IS NOT NULL AND expires_at>clock_timestamp() FOR UPDATE`,
    [tokenHash(token), order.id, user.id, user.email, order.total_amount],
  );
  if (!ticket || (requireVerified && !ticket.verified_at))
    fail(403, "Link thanh toán chưa xác nhận, đã dùng hoặc hết hạn. Hãy yêu cầu email mới.");
  return ticket;
}

export const markPaymentEmailSent = (id) =>
  pool.query(
    "UPDATE order_payment_confirmations SET sent_at=clock_timestamp() WHERE id=$1 AND consumed_at IS NULL",
    [id],
  );
export const revokePaymentEmail = (id) =>
  pool.query("UPDATE order_payment_confirmations SET consumed_at=now() WHERE id=$1", [id]);
