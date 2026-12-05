/**
 * Tập hợp các API đang được mở và quyền truy cập; là nguồn để xuất tài liệu API.
 */
import { endpoints as auth } from "./auth.routes.js";
import { endpoints as auctions } from "./auction.routes.js";
import { endpoints as admin } from "./admin.routes.js";
import { endpoints as wallet } from "./wallet.routes.js";
import { endpoints as orders } from "./order.routes.js";
import { endpoints as notifications } from "./notification.routes.js";
import { endpoints as watchlist } from "./watchlist.routes.js";
import * as category from "../controllers/category.controller.js";
import * as product from "../controllers/product.controller.js";
import { getPublicUserProfile } from "../controllers/user.controller.js";
import { getPaymentById } from "../controllers/payment.controller.js";
import { placeVerifiedBid } from "../controllers/bid.controller.js";
import { catalogHistory } from "../controllers/catalog.controller.js";
import { health } from "../controllers/health.controller.js";
import { endpoints as topups } from "./topup.routes.js";
import {
  locations,
  locationAddress,
  imageConfiguration,
  uploadImage,
} from "../controllers/discovery.controller.js";

// Route definitions for the Express MVC application, including existing controllers.
export const routes = [
  ...auth,
  ...auctions,
  ...admin,
  ...wallet,
  ...orders,
  ...notifications,
  ...watchlist,
  ...topups,
  ["GET", "health", health, "public"],
  ["GET", "locations/search", locations, "public"],
  ["GET", "locations/reverse", locationAddress, "public"],
  ["GET", "uploads/config", imageConfiguration, "user"],
  ["POST", "uploads/images", uploadImage, "user"],
  ["GET", "categories", category.categoryOptions, "public"],
  ["GET", "categories/:categoryId", category.getCategoryById, "public"],
  ["POST", "categories", category.createCategory, "admin"],
  ["PATCH", "categories/:categoryId", category.updateCategory, "admin"],
  ["GET", "products", product.getProducts, "public"],
  ["GET", "products/:productId", product.getProductById, "public"],
  ["POST", "products", product.createProduct, "user"],
  ["PATCH", "products/:productId", product.updateProduct, "user"],
  ["GET", "users/:userId", getPublicUserProfile, "public"],
  ["GET", "payments/:paymentId", getPaymentById, "user"],
  ["GET", "bids/auctions/:auctionId", catalogHistory, "optional"],
  ["POST", "bids/auctions/:auctionId", placeVerifiedBid, "user"],
];

/**
 * Tìm controller và tham số tương ứng với method/đường dẫn, phục vụ kiểm tra bảng API.
 */
export function matchRoute(method, path) {
  const input = path.split("/").filter(Boolean);
  for (const [verb, pattern, controller, access] of routes) {
    if (verb !== method) continue;
    const parts = pattern.split("/");
    if (parts.length !== input.length) continue;
    const params = {};
    let matches = true;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].startsWith(":")) params[parts[i].slice(1)] = input[i];
      else if (parts[i] !== input[i]) {
        matches = false;
        break;
      }
    }
    if (matches) return { controller, access, params };
  }
  return null;
}
