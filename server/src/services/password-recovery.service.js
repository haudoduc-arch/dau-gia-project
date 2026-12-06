/** Khôi phục qua email mà không tiết lộ email nào tồn tại; không thay role/admin verified hoặc ví. */
import { firebaseRecovery } from "./firebase-recovery.service.js";
import { firebaseConfiguration } from "./firebase-token.service.js";
import {
  reservePasswordReset,
  resetPasswordFromEmail,
} from "../repositories/password-recovery.repository.js";
import { fail } from "../utils/domain-error.js";

export const recoveryMessage =
  "Nếu email thuộc tài khoản đang hoạt động, bạn sẽ nhận được liên kết đặt lại mật khẩu. Vui lòng kiểm tra cả thư rác.";
export function createPasswordRecovery({ gateway = firebaseRecovery } = {}) {
  function enabled() {
    if (!firebaseConfiguration().enabled) fail(503, "Chức năng khôi phục mật khẩu đang tạm tắt.");
  }
  return {
    async forgot(email) {
      enabled();
      const user = await reservePasswordReset(email);
      if (user) {
        try {
          await gateway.send(user.email);
        } catch (error) {
          const code = /^[A-Z_]+$/.test(error.providerCode || "")
            ? error.providerCode
            : "UNAVAILABLE";
          console.warn(`[PasswordReset] provider=${code}`);
        }
      }
      return { message: recoveryMessage, retryAfterSeconds: 60 };
    },
    async reset(input) {
      enabled();
      const email = await gateway.inspect(input.oobCode);
      const provider = "firebase:" + firebaseConfiguration().projectId;
      const userId = await resetPasswordFromEmail(email, input.newPassword, provider, () =>
        gateway.confirm(input.oobCode, input.newPassword, email),
      );
      globalThis.auctionIO?.in(`user:${userId}`).disconnectSockets(true);
      return {
        ok: true,
        userId,
        message: "Mật khẩu đã được đặt lại. Vui lòng đăng nhập bằng mật khẩu mới.",
      };
    },
  };
}
export const passwordRecovery = createPasswordRecovery();
