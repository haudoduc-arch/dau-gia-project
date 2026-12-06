/**
 * Định nghĩa API cho đơn mua/bán và thanh toán sau đấu giá; các route đang mở được tập hợp trong
 * routes/index.js.
 */
import { getOrderById } from "../controllers/order.controller.js";
import { detailedOrders, payWithWallet } from "../controllers/order.controller.js";
import { delivery, updateDelivery } from "../controllers/delivery.controller.js";

export const endpoints = [
  ["GET", "orders", detailedOrders, "user"],
  ["GET", "orders/:orderId", getOrderById, "user"],
  ["POST", "orders/:orderId/pay", payWithWallet, "user"],
  ["GET", "orders/:orderId/delivery", delivery, "user"],
  ["POST", "orders/:orderId/delivery", updateDelivery, "user"],
];
