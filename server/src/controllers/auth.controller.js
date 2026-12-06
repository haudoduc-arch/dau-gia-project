/**
 * Nhận dữ liệu và trả HTTP cho đăng ký, đăng nhập và quản lý phiên đăng nhập; việc kiểm quyền được
 * thực hiện tại route.
 */
import { z } from "zod";
import { endpoint } from "../utils/endpoint.js";
import { credentials } from "../validators/auth.validator.js";
import * as service from "../services/auth.service.js";

/**
 * POST /api/auth/register: Tạo tài khoản/ví chờ email, trả vé giới hạn quyền; chưa đăng nhập.
 * Quyền: Không cần đăng nhập.
 */
export const register = endpoint(
  (req) => service.registerAccount(credentials.parse(req.body)),
  201,
);
/**
 * POST /api/auth/login: Kiểm mật khẩu; tài khoản mới chưa xong email nhận vé email, chưa nhận phiên.
 * Quyền: Không cần đăng nhập.
 */
export const login = endpoint((req) => service.loginAccount(credentials.parse(req.body)));
/**
 * GET /api/auth/me: Lấy thông tin tài khoản đang đăng nhập.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const me = endpoint((req) => service.publicUser(req.user));
/**
 * POST /api/auth/logout: Thu hồi phiên đăng nhập hiện tại.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const logout = endpoint(async (req) => {
  await service.logoutAccount(req.headers.authorization?.replace(/^Bearer /, "") || "");
  return { ok: true };
});
/**
 * POST /api/auth/profile: Cập nhật tên hiển thị của chính người đang đăng nhập.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const profile = endpoint((req) =>
  service.updateAccount(
    req.user.id,
    z.object({ fullName: z.string().trim().min(2).max(150) }).parse(req.body).fullName,
    z.object({ remindersEnabled: z.boolean().optional() }).parse(req.body).remindersEnabled,
  ),
);
