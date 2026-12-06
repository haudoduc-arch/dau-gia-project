/**
 * Đọc/ghi PostgreSQL cho đăng ký, đăng nhập và quản lý phiên đăng nhập; giữ kiểm tra phụ thuộc dữ
 * liệu ở tầng DB.
 */
import { pool, one, transaction } from "../config/database.js";

export const findActiveUserByEmail = (email) =>
  one(pool, "SELECT * FROM users WHERE email=$1 AND status='ACTIVE'", [email]);
export const findSessionUser = (hash) =>
  one(
    pool,
    `SELECT u.id,u.email,u.full_name,u.role,u.verified,u.email_verified_at,u.email_verification_required,u.auction_reminders_enabled FROM users u JOIN refresh_tokens t ON t.user_id=u.id WHERE t.token_hash=$1 AND t.revoked_at IS NULL AND t.expires_at>now() AND u.status='ACTIVE' AND (NOT u.email_verification_required OR u.email_verified_at IS NOT NULL)`,
    [hash],
  );
export const createSession = (userId, hash) =>
  pool.query(
    `INSERT INTO refresh_tokens(id,user_id,token_hash,expires_at) VALUES(gen_random_uuid(),$1,$2,now()+interval '7 days')`,
    [userId, hash],
  );
export const revokeSession = (hash) =>
  pool.query("UPDATE refresh_tokens SET revoked_at=now() WHERE token_hash=$1", [hash]);
export const createUserWithWallet = (email, passwordHash, fullName) =>
  transaction(async (db) => {
    const u = await one(
      db,
      "INSERT INTO users(id,email,password_hash,full_name,email_verification_required,updated_at) VALUES(gen_random_uuid(),$1,$2,$3,true,now()) RETURNING *",
      [email, passwordHash, fullName],
    );
    await db.query("INSERT INTO wallets(user_id) VALUES($1)", [u.id]);
    return u;
  });
export const updateProfile = (id, name, remindersEnabled) =>
  one(
    pool,
    "UPDATE users SET full_name=$2,auction_reminders_enabled=coalesce($3,auction_reminders_enabled),updated_at=now() WHERE id=$1 RETURNING *",
    [id, name, remindersEnabled ?? null],
  );
