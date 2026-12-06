/** Chỉ fixture DB local: biểu diễn email đã xác nhận để các bài test thanh toán/giao nhận cũ không gửi thư thật. */
import { randomBytes } from "node:crypto";
import { pool } from "../../src/config/database.js";
import { tokenHash } from "../../src/utils/password.js";
export async function confirmedPayment(orderId, userId) {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL).hostname))
    throw Error("Local fixture only");
  const token = randomBytes(32).toString("hex");
  await pool.query("UPDATE users SET email_verified_at=now() WHERE id=$1", [userId]);
  await pool.query(
    `INSERT INTO order_payment_confirmations(order_id,user_id,token_hash,email,amount,expires_at,sent_at,verified_at) SELECT o.id,u.id,$3,u.email,o.total_amount,now()+interval '10 minutes',now(),now() FROM orders o JOIN users u ON u.id=o.buyer_id WHERE o.id=$1 AND u.id=$2`,
    [orderId, userId, tokenHash(token)],
  );
  return { token };
}
