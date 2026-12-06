/**
 * Định nghĩa API cho đăng ký, đăng nhập và quản lý phiên đăng nhập; các route đang mở được tập hợp
 * trong routes/index.js.
 */
import * as controller from "../controllers/auth.controller.js";
import * as email from "../controllers/email-verification.controller.js";
import * as recovery from "../controllers/password-recovery.controller.js";

export const endpoints = [
  ["POST", "auth/email/pending/prepare", email.pendingPrepare, "public"],
  ["POST", "auth/email/pending/sync", email.pendingSynchronize, "public"],
  ["POST", "auth/password/forgot", recovery.forgot, "public"],
  ["POST", "auth/password/reset", recovery.reset, "public"],
  ["GET", "auth/email/config", email.configuration, "public"],
  ["POST", "auth/email/prepare", email.prepare, "user"],
  ["POST", "auth/email/sync", email.synchronize, "user"],
  ["POST", "auth/register", controller.register, "public"],
  ["POST", "auth/login", controller.login, "public"],
  ["GET", "auth/me", controller.me, "user"],
  ["POST", "auth/logout", controller.logout, "user"],
  ["POST", "auth/profile", controller.profile, "user"],
];
