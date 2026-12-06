/** API công khai cho quên mật khẩu: chỉ mã email được Google chấp nhận mới được đổi mật khẩu BE. */
import { z } from "zod";
import { endpoint } from "../utils/endpoint.js";
import { passwordRecovery } from "../services/password-recovery.service.js";

/** POST /api/auth/password/forgot: luôn trả thông điệp chung, có giới hạn gửi lại. */
export const forgot = endpoint((req) =>
  passwordRecovery.forgot(
    z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .max(320)
          .transform((v) => v.toLowerCase()),
      })
      .parse(req.body).email,
  ),
);

/** POST /api/auth/password/reset: mã dùng một lần, mật khẩu mới 8–128 ký tự; thu hồi mọi phiên cũ. */
export const reset = endpoint((req) =>
  passwordRecovery.reset(
    z
      .object({
        oobCode: z.string().min(10).max(2048),
        newPassword: z.string().min(8).max(128),
      })
      .parse(req.body),
  ),
);
