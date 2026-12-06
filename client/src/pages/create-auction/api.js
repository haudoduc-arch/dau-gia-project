/**
 * Tập hợp lời gọi API cho đăng sản phẩm và phiên; component và hook không phải lặp lại địa chỉ
 * HTTP.
 */
import { getSession } from "../../shared/auth/session.js";
import { API_URL, ApiError, api } from "../../shared/api/client.js";

export const listingApi = {
  categories: () => api("categories"),
  create: (input) => api("auctions", input),
  detail: (id) => api("auctions/" + id),
  update: (id, input) => api("auctions/" + id + "/listing", input, { method: "PATCH" }),
  uploadConfig: () => api("uploads/config"),
  uploadImage: uploadProductImage,
};

/** Gửi multipart ảnh với timeout riêng; không đặt Content-Type để trình duyệt tự tạo boundary. */
async function uploadProductImage(file) {
  const body = new FormData();
  body.set("file", file);
  let response;
  try {
    response = await fetch(API_URL + "/api/uploads/images", {
      method: "POST",
      headers: { Authorization: "Bearer " + getSession()?.token },
      body,
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new Error("Không thể tải ảnh lên máy chủ. Vui lòng thử lại.");
  }
  const result = await response.json().catch(() => null);
  if (!result) throw new Error("Máy chủ chưa phản hồi được. Vui lòng thử tải ảnh lại.");
  if (!response.ok) throw new ApiError(result.error || "Không tải được ảnh.", response.status);
  return result.data.url;
}
