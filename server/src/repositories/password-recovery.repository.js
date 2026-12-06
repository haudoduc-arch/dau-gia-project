/** DB khôi phục mật khẩu: giới hạn yêu cầu, khóa tài khoản, đổi mật khẩu băm và thu hồi mọi phiên. */
import { pool, one, transaction, notify } from "../config/database.js";
import { hashPassword } from "../utils/password.js";
import { fail } from "../utils/domain-error.js";

export const reservePasswordReset = (email) =>
  one(
    pool,
    `UPDATE users SET password_reset_requested_at=clock_timestamp()
 WHERE email=$1 AND status='ACTIVE' AND (password_reset_requested_at IS NULL
 OR password_reset_requested_at<=clock_timestamp()-interval '60 seconds') RETURNING id,email`,
    [email],
  );

/** Giữ khóa trong lúc tiêu thụ mã Google: cùng tài khoản không được đồng thời ghi hai mật khẩu. */
export async function resetPasswordFromEmail(email, password, provider, consumeCode) {
  const passwordHash = hashPassword(password);
  return transaction(async (db) => {
    const user = await one(
      db,
      "SELECT * FROM users WHERE email=$1 AND status='ACTIVE' FOR UPDATE",
      [email],
    );
    if (!user) fail(422, "Liên kết khôi phục không hợp lệ hoặc tài khoản không còn hoạt động.");
    const identity = await consumeCode();
    if (identity.email !== email) fail(422, "Email khôi phục không khớp tài khoản.");
    const linked = await one(
      db,
      "SELECT provider_user_id FROM auth_identities WHERE user_id=$1 AND provider=$2",
      [user.id, provider],
    );
    if (linked && linked.provider_user_id !== identity.uid)
      fail(409, "Liên kết xác thực đã thay đổi. Vui lòng liên hệ quản trị viên.");
    if (!linked)
      await db.query(
        "INSERT INTO auth_identities(id,user_id,provider,provider_user_id) VALUES(gen_random_uuid(),$1,$2,$3)",
        [user.id, provider, identity.uid],
      );
    // Mã PASSWORD_RESET hợp lệ chứng minh quyền dùng hộp thư, kể cả tài khoản chưa liên kết trước đó.
    await db.query(
      "UPDATE order_payment_confirmations SET consumed_at=now() WHERE user_id=$1 AND consumed_at IS NULL",
      [user.id],
    );
    await db.query(
      "UPDATE users SET password_hash=$2,email_verified_at=coalesce(email_verified_at,clock_timestamp()),updated_at=now() WHERE id=$1",
      [user.id, passwordHash],
    );
    await db.query(
      "UPDATE refresh_tokens SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL",
      [user.id],
    );
    await db.query(
      "UPDATE email_verification_tickets SET consumed_at=now() WHERE user_id=$1 AND consumed_at IS NULL",
      [user.id],
    );
    await notify(
      db,
      user.id,
      "PASSWORD_RESET",
      "Mật khẩu đã được đặt lại",
      "Mọi phiên đăng nhập cũ đã được thu hồi. Vui lòng đăng nhập bằng mật khẩu mới.",
    );
    return user.id;
  });
}
