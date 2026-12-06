/** Vé email tách khỏi bảng phiên đăng nhập; không dùng được làm bearer token cho API tài khoản. */
import { randomBytes } from "node:crypto";
import { pool, one, transaction } from "../config/database.js";
import { tokenHash } from "../utils/password.js";
import { fail } from "../utils/domain-error.js";

export async function issueEmailTicket(userId) {
  return transaction(async (db) => {
    await db.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [userId]);
    const token = randomBytes(32).toString("hex");
    await db.query("DELETE FROM email_verification_tickets WHERE user_id=$1", [userId]);
    await db.query(
      "INSERT INTO email_verification_tickets(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '30 minutes')",
      [userId, tokenHash(token)],
    );
    return token;
  });
}
export async function resolveEmailTicket(token) {
  const user = await one(
    pool,
    `SELECT u.* FROM email_verification_tickets t JOIN users u ON u.id=t.user_id
    WHERE t.token_hash=$1 AND t.consumed_at IS NULL AND t.expires_at>clock_timestamp() AND u.status='ACTIVE'`,
    [tokenHash(token)],
  );
  if (!user) fail(422, "Phiên xác thực email đã hết hạn. Hãy nhập email và mật khẩu để tiếp tục.");
  return user;
}
export const consumeEmailTickets = (userId) =>
  pool.query(
    "UPDATE email_verification_tickets SET consumed_at=now() WHERE user_id=$1 AND consumed_at IS NULL",
    [userId],
  );
