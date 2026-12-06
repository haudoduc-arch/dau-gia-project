/** Kiểm chữ ký Firebase ID token bằng khóa công khai Google; không cần Service Account/private key. */
import { createRemoteJWKSet, jwtVerify } from "jose";
import { fail } from "../utils/domain-error.js";

const googleKeys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
  { timeoutDuration: 8000 },
);

export const firebaseConfiguration = () => ({
  enabled: process.env.FIREBASE_EMAIL_ENABLED !== "false",
  projectId: process.env.FIREBASE_PROJECT_ID || "do-an-dau-gia",
});

/** Factory cho phép test bằng cặp khóa local; runtime luôn dùng khóa công khai chính thức Google. */
export function createFirebaseTokenVerifier({ projectId, keys = googleKeys }) {
  return async (token) => {
    let payload;
    try {
      ({ payload } = await jwtVerify(token, keys, {
        algorithms: ["RS256"],
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        requiredClaims: ["exp", "iat", "sub", "auth_time"],
        maxTokenAge: "1h",
        clockTolerance: 5,
      }));
    } catch (error) {
      if (!error.code || ["ERR_JWKS_TIMEOUT", "ERR_JWKS_INVALID"].includes(error.code))
        fail(503, "Chưa kết nối được dịch vụ xác thực email. Vui lòng thử lại.");
      // Không trả 401: token Firebase lỗi không được làm FE xóa phiên đăng nhập BE còn hợp lệ.
      fail(422, "Phiên xác thực email không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.");
    }
    if (
      typeof payload.sub !== "string" ||
      !payload.sub.trim() ||
      payload.sub.length > 128 ||
      typeof payload.email !== "string" ||
      payload.email.length > 320 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) ||
      typeof payload.email_verified !== "boolean" ||
      typeof payload.auth_time !== "number" ||
      payload.auth_time < 0 ||
      payload.auth_time > Date.now() / 1000 + 5
    )
      fail(422, "Token xác thực email thiếu thông tin hợp lệ.");
    return {
      uid: payload.sub,
      email: payload.email.toLowerCase(),
      verified: payload.email_verified,
    };
  };
}

export function verifyFirebaseToken(token) {
  const config = firebaseConfiguration();
  if (!config.enabled) fail(503, "Chức năng xác thực email đang tạm tắt.");
  return createFirebaseTokenVerifier({ projectId: config.projectId })(token);
}
