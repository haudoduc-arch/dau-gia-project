/**
 * Điều phối nghiệp vụ đăng ký, đăng nhập và quản lý phiên đăng nhập; giao việc đọc/ghi DB cho
 * repository.
 */
import { randomBytes } from "node:crypto";
import * as repository from "../repositories/auth.repository.js";
import { hashPassword, verifyPassword, tokenHash } from "../utils/password.js";
import { fail } from "../utils/domain-error.js";
import { issueEmailTicket } from "../repositories/email-ticket.repository.js";

export const publicUser = (u) => ({
  id: u.id,
  email: u.email,
  fullName: u.full_name,
  role: u.role,
  verified: u.verified,
  emailVerified: !!u.email_verified_at,
  emailVerifiedAt: u.email_verified_at ?? null,
  emailVerificationRequired: !!u.email_verification_required,
  remindersEnabled: u.auction_reminders_enabled ?? true,
});
/**
 * Tạo token ngẫu nhiên; chỉ lưu giá trị băm trong DB.
 */
export async function session(userId) {
  const token = randomBytes(32).toString("hex");
  await repository.createSession(userId, tokenHash(token));
  return token;
}
/**
 * Xác định tài khoản từ bearer token và kiểm tra quyền quản trị khi được yêu cầu.
 */
export async function authenticate(request, admin = false) {
  const authorization =
    request.headers?.get?.("authorization") ?? request.headers?.authorization ?? "";
  const user = await repository.findSessionUser(tokenHash(authorization.replace(/^Bearer /, "")));
  if (!user) fail(401, "Vui lòng đăng nhập.");
  if (admin && user.role !== "ADMIN") fail(403, "Chỉ quản trị viên được thực hiện.");
  return user;
}
/**
 * Tạo tài khoản/ví và vé email; chưa cấp phiên đăng nhập trước xác thực email.
 */
export async function registerAccount(input) {
  if (!input.fullName) fail(422, "Cần họ tên.");
  const user = await repository.createUserWithWallet(
    input.email,
    hashPassword(input.password),
    input.fullName,
  );
  return {
    user: publicUser(user),
    emailVerificationRequired: true,
    verificationToken: await issueEmailTicket(user.id),
  };
}
/**
 * Kiểm tra email/mật khẩu và cấp một phiên đăng nhập mới.
 */
export async function loginAccount(input) {
  const user = await repository.findActiveUserByEmail(input.email);
  if (!user || !verifyPassword(input.password, user.password_hash))
    fail(401, "Email hoặc mật khẩu không đúng.");
  if (user.email_verification_required && !user.email_verified_at)
    return {
      user: publicUser(user),
      emailVerificationRequired: true,
      verificationToken: await issueEmailTicket(user.id),
    };
  return { user: publicUser(user), token: await session(user.id) };
}
export const logoutAccount = (token) => repository.revokeSession(tokenHash(token));
export const updateAccount = async (id, name, remindersEnabled) =>
  publicUser(await repository.updateProfile(id, name, remindersEnabled));
