/**
 * Nhận dữ liệu và trả HTTP cho kiểm tra API và kết nối DB; việc kiểm quyền được thực hiện tại
 * route.
 */
import { endpoint } from "../utils/endpoint.js";
import { checkDatabase } from "../repositories/health.repository.js";

/**
 * GET /api/health: Kiểm tra API và khả năng kết nối cơ sở dữ liệu.
 * Quyền: Không cần đăng nhập.
 */
export const health = endpoint(async () => {
  await checkDatabase();
  return {
    status: "ok",
    serverTime: new Date().toISOString(),
    ...(process.env.RENDER === "true"
      ? {
          deployment: {
            repository: process.env.RENDER_GIT_REPO_SLUG || null,
            branch: process.env.RENDER_GIT_BRANCH || null,
            commit: process.env.RENDER_GIT_COMMIT || null,
          },
        }
      : {}),
  };
});
