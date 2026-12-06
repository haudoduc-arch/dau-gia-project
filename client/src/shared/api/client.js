/**
 * Gửi HTTP kèm token và timeout; chuẩn hóa lỗi, báo hết phiên khi máy chủ trả 401.
 */
import { getSession } from "../auth/session.js";

export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
export class ApiError extends Error {
  constructor(message, status = 0, details = [], retryAfterSeconds = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export async function api(path, body, options = {}) {
  const token = getSession()?.token;
  let response;
  try {
    response = await fetch(`${API_URL}/api/${path}`, {
      method: options.method || (body === undefined ? "GET" : "POST"),
      signal:
        options.signal || AbortSignal.timeout(Number(import.meta.env.VITE_API_TIMEOUT_MS) || 15000),
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (error.name === "AbortError" && options.signal) throw error;
    throw new ApiError("Không thể kết nối máy chủ. Vui lòng thử lại.");
  }
  const result = await response
    .json()
    .catch(() => ({ error: "Máy chủ trả về dữ liệu không hợp lệ." }));
  if (!response.ok) {
    // Gửi kèm token của request để tab không xóa phiên mới vì phản hồi 401 đến muộn của phiên cũ.
    if (response.status === 401 && token)
      window.dispatchEvent(new CustomEvent("auction:session-expired", { detail: { token } }));
    throw new ApiError(
      typeof result.error === "string"
        ? result.error
        : result.error?.message || "Thao tác chưa thành công.",
      response.status,
      result.details || result.error?.details || [],
      response.status === 429
        ? Math.max(1, Number(result.retryAfterSeconds || response.headers.get("Retry-After")) || 60)
        : 0,
    );
  }
  return result.data;
}
