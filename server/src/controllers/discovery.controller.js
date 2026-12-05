/** API địa điểm công khai và upload ảnh cần đăng nhập; tách riêng khỏi controller đấu giá. */
import multer from "multer";
import { endpoint } from "../utils/endpoint.js";
import { fail } from "../utils/domain-error.js";
import { searchLocations, reverseLocation } from "../services/location.service.js";
import {
  MAX_IMAGE_BYTES,
  uploadConfiguration,
  uploadProductImage,
} from "../services/image-upload.service.js";

const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 0 },
}).single("file");
const uploads = new Map();
let activeUploads = 0;
/** GET /api/locations/search: tìm theo tên khi bấm tìm; tối đa 5 kết quả, không autocomplete. */
export const locations = endpoint((req) => searchLocations(req.urlObject.searchParams.get("q")));
/** GET /api/locations/reverse: Tra tên khu vực từ GPS; không ghi tọa độ người mua vào DB. */
export const locationAddress = endpoint((req) =>
  reverseLocation({
    latitude: req.urlObject.searchParams.get("latitude") ?? undefined,
    longitude: req.urlObject.searchParams.get("longitude") ?? undefined,
  }),
);
/** GET /api/uploads/config: cho form biết kho ảnh đã bật và các giới hạn file được nhận. */
export const imageConfiguration = endpoint(() => uploadConfiguration());
/** POST /api/uploads/images: Nhận một ảnh tối đa 5 MB và trả URL Cloudinary; cần đăng nhập. */
export const uploadImage = async (req, res, next) => {
  let acquired = false;
  try {
    if (!uploadConfiguration().enabled)
      fail(503, "Upload ảnh chưa được cấu hình. Vui lòng thử lại sau.");
    // Giới hạn theo người và tổng số upload trong instance trước khi Multer giữ file trong RAM.
    const now = Date.now();
    for (const [id, value] of uploads) if (value.expires <= now) uploads.delete(id);
    const bucket = uploads.get(req.user.id) || { count: 0, expires: now + 600000 };
    if (bucket.count >= 30) fail(429, "Bạn đã tải nhiều ảnh. Vui lòng thử lại sau 10 phút.");
    if (activeUploads >= 3) fail(429, "Kho ảnh đang bận. Vui lòng thử lại sau ít giây.");
    bucket.count++;
    uploads.set(req.user.id, bucket);
    activeUploads++;
    acquired = true;
    await new Promise((resolve, reject) =>
      parser(req, res, (error) => (error ? reject(error) : resolve())),
    );
    const result = await uploadProductImage(req.user.id, req.file);
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    if (error instanceof multer.MulterError)
      return next(
        Object.assign(
          new Error(
            error.code === "LIMIT_FILE_SIZE"
              ? "Mỗi ảnh không được quá 5 MB."
              : "Chỉ tải một ảnh JPG, PNG hoặc WebP mỗi lần.",
          ),
          { status: error.code === "LIMIT_FILE_SIZE" ? 413 : 422 },
        ),
      );
    next(error);
  } finally {
    if (acquired) activeUploads--;
  }
};
