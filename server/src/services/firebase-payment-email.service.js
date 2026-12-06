/** Firebase gửi EMAIL_SIGNIN và tiêu thụ mã ở BE; không chấp nhận ID token do trình duyệt tự chọn. */
import { firebaseConfiguration, verifyFirebaseToken } from "./firebase-token.service.js";
import { fail } from "../utils/domain-error.js";

export function createFirebasePaymentEmail({
  fetcher = fetch,
  verifyToken = verifyFirebaseToken,
} = {}) {
  async function call(action, body) {
    if (!firebaseConfiguration().enabled) fail(503, "Xác nhận thanh toán qua email đang tạm tắt.");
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
      if (["OPERATION_NOT_ALLOWED", "PASSWORD_LOGIN_DISABLED"].includes(code))
        fail(
          503,
          "Chưa bật Email link trong Firebase Authentication. Vui lòng liên hệ quản trị viên.",
        );
      if (["UNAUTHORIZED_DOMAIN", "INVALID_CONTINUE_URI"].includes(code))
        fail(503, "Địa chỉ nhận link thanh toán chưa được cấu hình trong Firebase.");
      if (["TOO_MANY_ATTEMPTS_TRY_LATER", "QUOTA_EXCEEDED"].includes(code))
        fail(429, "Dịch vụ email đang giới hạn yêu cầu. Vui lòng thử lại sau.");
      fail(422, "Liên kết email không hợp lệ, đã dùng hoặc hết hạn. Hãy yêu cầu email mới.");
    }
    return data;
  }
  return {
    async send(email, continueUrl) {
      await call("sendOobCode", {
        requestType: "EMAIL_SIGNIN",
        email,
        continueUrl,
        canHandleCodeInApp: true,
      });
    },
    async confirm(email, oobCode) {
      const result = await call("signInWithEmailLink", { email, oobCode });
      const identity = await verifyToken(result.idToken);
      if (!identity.verified || identity.email !== email || identity.uid !== result.localId)
        fail(422, "Email trong liên kết không khớp tài khoản thanh toán.");
      return identity;
    },
  };
}
export const firebasePaymentEmail = createFirebasePaymentEmail();
