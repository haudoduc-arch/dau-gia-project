/** Điều phối xác thực email; giao kiểm token cho Firebase verifier và mọi thao tác DB cho repository. */
import { firebaseConfiguration, verifyFirebaseToken } from "./firebase-token.service.js";
import { publicUser } from "./auth.service.js";
import {
  resolveEmailTicket,
  consumeEmailTickets,
} from "../repositories/email-ticket.repository.js";
import { fail } from "../utils/domain-error.js";
import {
  reserveEmailVerificationRequest,
  linkVerifiedEmail,
} from "../repositories/email-verification.repository.js";

/** Kiểm trạng thái cấu hình, kiểm mật khẩu và giữ khoảng chờ tại DB trước khi FE yêu cầu gửi thư. */
export async function prepareEmailVerification(userId, password) {
  const config = firebaseConfiguration();
  if (!config.enabled) fail(503, "Chức năng xác thực email đang tạm tắt.");
  return { ...(await reserveEmailVerificationRequest(userId, password)), ...config };
}

/** Factory cho test khóa local; runtime xác minh token Google trước khi mở transaction liên kết. */
export function createEmailSynchronizer({ verifyToken = verifyFirebaseToken } = {}) {
  return async (userId, input) => {
    const identity = await verifyToken(input.idToken);
    const provider = "firebase:" + firebaseConfiguration().projectId;
    return publicUser(await linkVerifiedEmail(userId, input, identity, provider));
  };
}
export const synchronizeEmailVerification = createEmailSynchronizer();

/** Trước đăng nhập chỉ cho gửi/kiểm email bằng vé giới hạn quyền và mật khẩu tài khoản. */
export async function preparePendingEmail(input) {
  const user = await resolveEmailTicket(input.verificationToken);
  return prepareEmailVerification(user.id, input.currentPassword);
}
export function createPendingEmailSynchronizer(options) {
  const synchronize = createEmailSynchronizer(options);
  return async (input) => {
    const user = await resolveEmailTicket(input.verificationToken);
    const updated = await synchronize(user.id, input);
    if (updated.emailVerified) await consumeEmailTickets(user.id);
    return updated;
  };
}
export const synchronizePendingEmail = createPendingEmailSynchronizer();
