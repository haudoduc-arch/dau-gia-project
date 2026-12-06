/** DB cho liên kết Firebase và email: khóa tài khoản, kiểm mật khẩu, giới hạn yêu cầu và chống thông báo trùng. */
import { pool, one, transaction, notify } from "../config/database.js";
import { verifyPassword } from "../utils/password.js";
import { fail } from "../utils/domain-error.js";

/** Giữ lượt yêu cầu nguyên tử để nhiều tab không vượt khoảng chờ gửi lại. */
export async function reserveEmailVerificationRequest(userId, password) {
  const user = await one(pool, "SELECT * FROM users WHERE id=$1 AND status='ACTIVE'", [userId]);
  if (!user || !verifyPassword(password, user.password_hash))
    fail(403, "Mật khẩu hiện tại không đúng.");
  const reserved = await one(
    pool,
    `UPDATE users SET email_verification_requested_at=clock_timestamp()
    WHERE id=$1 AND (email_verification_requested_at IS NULL
      OR email_verification_requested_at<=clock_timestamp()-interval '60 seconds') RETURNING id`,
    [userId],
  );
  if (!reserved) fail(429, "Vui lòng đợi 60 giây trước khi yêu cầu gửi lại email.");
  return { email: user.email, retryAfterSeconds: 60 };
}

/** Liên kết UID đã được service kiểm token; chỉ transaction này được ghi email_verified_at. */
export async function linkVerifiedEmail(userId, input, identity, provider) {
  return transaction(async (db) => {
    const user = await one(db, "SELECT * FROM users WHERE id=$1 AND status='ACTIVE' FOR UPDATE", [
      userId,
    ]);
    if (!user) fail(403, "Tài khoản không còn hoạt động.");
    if (user.email.toLowerCase() !== identity.email)
      fail(403, "Email xác thực không trùng email tài khoản đang đăng nhập.");
    const linked = await one(
      db,
      "SELECT provider_user_id FROM auth_identities WHERE user_id=$1 AND provider=$2",
      [userId, provider],
    );
    if (linked && linked.provider_user_id !== identity.uid)
      fail(
        409,
        "Email đang liên kết với một tài khoản xác thực khác. Vui lòng liên hệ quản trị viên.",
      );
    if (!linked) {
      if (!input.currentPassword || !verifyPassword(input.currentPassword, user.password_hash))
        fail(403, "Cần mật khẩu hiện tại để liên kết xác thực email lần đầu.");
      const owner = await one(
        db,
        "SELECT user_id FROM auth_identities WHERE provider=$1 AND provider_user_id=$2",
        [provider, identity.uid],
      );
      if (owner && owner.user_id !== userId) fail(409, "Tài khoản xác thực này đã được liên kết.");
      await db.query(
        "INSERT INTO auth_identities(id,user_id,provider,provider_user_id) VALUES(gen_random_uuid(),$1,$2,$3)",
        [userId, provider, identity.uid],
      );
    }
    if (identity.verified && !user.email_verified_at) {
      await db.query(
        "UPDATE users SET email_verified_at=clock_timestamp(),updated_at=now() WHERE id=$1",
        [userId],
      );
      await notify(
        db,
        userId,
        "EMAIL_VERIFIED",
        "Email đã được xác thực",
        "Đã xác nhận quyền sử dụng email của tài khoản.",
      );
    }
    const updated = await one(db, "SELECT * FROM users WHERE id=$1", [userId]);
    return updated;
  });
}
