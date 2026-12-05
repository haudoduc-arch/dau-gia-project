/** Kiểm tra nội dung ảnh rồi upload có chữ ký lên Cloudinary; khóa bí mật chỉ tồn tại trên BE. */
import { createHash, randomUUID } from "node:crypto";
import { fail } from "../utils/domain-error.js";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Chỉ trả trạng thái và giới hạn công khai cho FE, không trả thông tin xác thực Cloudinary. */
export function uploadConfiguration() {
  return {
    enabled: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
    ),
    maxBytes: MAX_IMAGE_BYTES,
    maxImages: 8,
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
  };
}
/** Đối chiếu byte nhận dạng với MIME; không tin riêng tên file hoặc loại do trình duyệt gửi. */
export function validateImage(file) {
  if (!file?.buffer?.length) fail(422, "Vui lòng chọn một ảnh.");
  if (file.buffer.length > MAX_IMAGE_BYTES) fail(413, "Mỗi ảnh không được quá 5 MB.");
  const bytes = file.buffer;
  const detected =
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString() === "RIFF" &&
    bytes.subarray(8, 12).toString() === "WEBP"
      ? "image/webp"
      : bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? "image/png"
        : bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
          ? "image/jpeg"
          : null;
  if (!detected || file.mimetype !== detected) fail(422, "Chỉ nhận ảnh JPG, PNG hoặc WebP hợp lệ.");
  return detected;
}
/** Ký upload ở BE, gửi file sang kho ảnh và chỉ trả URL HTTPS đã kiểm tra cho form đăng bán. */
export async function uploadProductImage(userId, file) {
  if (!uploadConfiguration().enabled)
    fail(503, "Upload ảnh chưa được cấu hình. Vui lòng thử lại sau.");
  const mime = validateImage(file);
  const parameters = {
    folder: `dau-gia/products/${userId}`,
    public_id: randomUUID(),
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  // Cloudinary yêu cầu tham số sắp theo tên, nối secret rồi băm SHA-256; không dùng HMAC VNPAY.
  const signed = Object.keys(parameters)
    .sort()
    .map((key) => `${key}=${parameters[key]}`)
    .join("&");
  const signature = createHash("sha256")
    .update(signed + process.env.CLOUDINARY_API_SECRET)
    .digest("hex");
  const data = new FormData();
  for (const [key, value] of Object.entries(parameters)) data.set(key, value);
  data.set("api_key", process.env.CLOUDINARY_API_KEY);
  data.set("signature", signature);
  data.set("file", new Blob([file.buffer], { type: mime }), "product-image");
  let response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(process.env.CLOUDINARY_CLOUD_NAME)}/image/upload`,
      { method: "POST", body: data, signal: AbortSignal.timeout(30000) },
    );
  } catch {
    fail(503, "Không thể tải ảnh lên kho lưu trữ. Vui lòng thử lại.");
  }
  if (!response.ok)
    fail(502, "Kho ảnh chưa nhận được ảnh. Vui lòng thử lại hoặc kiểm tra cấu hình Cloudinary.");
  const result = await response.json();
  if (!/^https:\/\/res\.cloudinary\.com\//.test(result.secure_url || ""))
    fail(502, "Kho ảnh trả về địa chỉ không hợp lệ.");
  return { url: result.secure_url, width: result.width, height: result.height };
}
