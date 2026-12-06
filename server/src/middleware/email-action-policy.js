/** Kiểm email và duyệt admin từ DB cho đăng/sửa sản phẩm/trả đơn; không tin các cờ do FE gửi. */
import { fail } from "../utils/domain-error.js";

const protectedActions = new Set([
  "POST products",
  "PATCH products/:productId",
  "POST auctions",
  "PATCH auctions/:auctionId",
  "PATCH auctions/:auctionId/listing",
  "POST orders/:orderId/pay",
  "POST orders/:orderId/payment-email",
  "POST orders/:orderId/payment-email/details",
  "POST orders/:orderId/payment-email/confirm",
]);
export function requireEmailForAction(method, route, user) {
  if (protectedActions.has(`${method} ${route}`) && user?.role !== "ADMIN" && !user?.verified)
    fail(403, "Tài khoản đang chờ quản trị viên xác minh trước khi đăng sản phẩm hoặc thanh toán.");
  if (protectedActions.has(`${method} ${route}`) && !user?.email_verified_at)
    fail(
      403,
      "Vui lòng xác thực email tại Hồ sơ → Tài khoản trước khi đăng sản phẩm hoặc thanh toán.",
    );
}
