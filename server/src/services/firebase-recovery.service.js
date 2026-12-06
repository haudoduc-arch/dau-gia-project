/** Gửi/kiểm mã khôi phục qua Firebase HTTPS API; không log mật khẩu, email, oobCode hoặc ID token. */
import { randomBytes } from "node:crypto";
import { fail } from "../utils/domain-error.js";
import { firebaseConfiguration, verifyFirebaseToken } from "./firebase-token.service.js";

export function createFirebaseRecoveryGateway({
  fetcher = fetch,
  verifyToken = verifyFirebaseToken,
} = {}) {
  async function call(action, body) {
    if (!firebaseConfiguration().enabled) fail(503, "Chức năng khôi phục mật khẩu đang tạm tắt.");
    const key = process.env.FIREBASE_API_KEY || "AIzaSyBdaTFY1rrv8shk-FseuHR1M7r4U8xhRuQ";
    let response, data;
    try {
      response = await fetcher(
        `https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Firebase-Locale": "vi" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(8000),
        },
      );
      data = await response.json();
    } catch {
      fail(503, "Chưa kết nối được dịch vụ email. Vui lòng thử lại.");
    }
    if (!response.ok) {
      const code = String(data?.error?.message || "UNKNOWN").split(" : ")[0];
      const error = Object.assign(
        new Error(
          ["INVALID_OOB_CODE", "EXPIRED_OOB_CODE"].includes(code)
            ? "Liên kết đã hết hạn hoặc đã được sử dụng. Hãy yêu cầu email mới."
            : code.startsWith("WEAK_PASSWORD") || code === "PASSWORD_DOES_NOT_MEET_REQUIREMENTS"
              ? "Mật khẩu chưa đáp ứng yêu cầu. Hãy chọn mật khẩu mạnh hơn."
              : "Chưa hoàn tất được khôi phục mật khẩu. Vui lòng thử lại.",
        ),
        { status: code === "OPERATION_NOT_ALLOWED" ? 503 : 422, providerCode: code },
      );
      throw error;
    }
    return data;
  }
  return {
    /** Tạo tài khoản xác thực nếu chưa có; chỉ gắn với BE sau khi chứng minh bằng link email. */
    async send(email) {
      try {
        await call("signUp", {
          email,
          password: randomBytes(32).toString("base64url"),
          returnSecureToken: false,
        });
      } catch (error) {
        if (error.providerCode !== "EMAIL_EXISTS") throw error;
      }
      const url = new URL("/login", process.env.FRONTEND_URL || "http://localhost:5173");
      await call("sendOobCode", {
        requestType: "PASSWORD_RESET",
        email,
        continueUrl: url.toString(),
      });
    },
    async inspect(oobCode) {
      const result = await call("resetPassword", { oobCode });
      if (result.requestType !== "PASSWORD_RESET" || typeof result.email !== "string")
        fail(422, "Liên kết khôi phục mật khẩu không hợp lệ.");
      return result.email.toLowerCase();
    },
    /** Firebase tiêu thụ mã một lần; ID token mới xác nhận UID/project trước khi BE đổi mật khẩu. */
    async confirm(oobCode, password, email) {
      const result = await call("resetPassword", { oobCode, newPassword: password });
      if (result.requestType !== "PASSWORD_RESET" || result.email?.toLowerCase() !== email)
        fail(422, "Liên kết khôi phục mật khẩu không khớp tài khoản.");
      const session = await call("signInWithPassword", {
        email,
        password,
        returnSecureToken: true,
      });
      const identity = await verifyToken(session.idToken);
      if (identity.email !== email || identity.uid !== session.localId)
        fail(422, "Tài khoản xác thực không khớp yêu cầu khôi phục.");
      return identity;
    },
  };
}
export const firebaseRecovery = createFirebaseRecoveryGateway();
