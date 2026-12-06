/** API xác thực email: bearer token xác định tài khoản BE; Firebase ID token chứng minh email ở dịch vụ ngoài. */
import { z } from "zod";
import { endpoint } from "../utils/endpoint.js";
import { firebaseConfiguration } from "../services/firebase-token.service.js";
import {
  prepareEmailVerification,
  synchronizeEmailVerification,
  preparePendingEmail,
  synchronizePendingEmail,
} from "../services/email-verification.service.js";

/** GET /api/auth/email/config: cấu hình công khai và thời gian chờ; không trả khóa bí mật. */
export const configuration = endpoint(() => ({ ...firebaseConfiguration(), cooldownSeconds: 60 }));

/** POST /api/auth/email/prepare: kiểm mật khẩu và giữ một lượt yêu cầu; chưa đánh dấu đã gửi hay đã xác thực. */
export const prepare = endpoint((req) => {
  const input = z.object({ currentPassword: z.string().min(8).max(128) }).parse(req.body);
  return prepareEmailVerification(req.user.id, input.currentPassword);
});

/** POST /api/auth/email/sync: liên kết UID lần đầu bằng mật khẩu; chỉ token Google ký mới được xác nhận email. */
export const synchronize = endpoint((req) => {
  const input = z
    .object({
      idToken: z.string().min(20).max(12000),
      currentPassword: z.string().min(8).max(128).optional(),
    })
    .parse(req.body);
  return synchronizeEmailVerification(req.user.id, input);
});

const pendingTicket = z.string().regex(/^[a-f0-9]{64}$/);
/** POST /api/auth/email/pending/prepare: vé email + mật khẩu, không cấp phiên đăng nhập. */
export const pendingPrepare = endpoint((req) =>
  preparePendingEmail(
    z
      .object({ verificationToken: pendingTicket, currentPassword: z.string().min(8).max(128) })
      .parse(req.body),
  ),
);
/** POST /api/auth/email/pending/sync: chỉ đồng bộ email, không trả bearer token. */
export const pendingSynchronize = endpoint((req) =>
  synchronizePendingEmail(
    z
      .object({
        verificationToken: pendingTicket,
        idToken: z.string().min(20).max(12000),
        currentPassword: z.string().min(8).max(128).optional(),
      })
      .parse(req.body),
  ),
);
