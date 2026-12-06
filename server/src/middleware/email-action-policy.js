/** Kiểm email từ dữ liệu BE cho thao tác đăng/sửa sản phẩm và trả đơn; không tin emailVerified trong body. */
import { fail } from "../utils/domain-error.js";

const protectedActions = new Set([
  "POST products",
  "PATCH products/:productId",
  "POST auctions",
  "PATCH auctions/:auctionId",
  "PATCH auctions/:auctionId/listing",
  "POST orders/:orderId/pay",
]);
export function requireEmailForAction(method, route, user) {
  if (protectedActions.has(`${method} ${route}`) && !user?.email_verified_at)
    fail(
      403,
      "Vui lòng xác thực email tại Hồ sơ → Tài khoản trước khi đăng sản phẩm hoặc thanh toán.",
    );
}
