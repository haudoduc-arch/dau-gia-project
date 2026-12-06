/**
 * Điều phối nghiệp vụ đơn mua/bán và thanh toán sau đấu giá; giao việc đọc/ghi DB cho repository.
 */
import {
  countOrdersForUser,
  findOrderForUser,
  findOrdersForUser,
} from "../repositories/order.repository.js";
import { findDetailedOrders } from "../repositories/order.repository.js";
import { payOrder } from "../repositories/order-payment.repository.js";

export const getUserOrders = async (userId, { page, limit, status }) => {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    findOrdersForUser({ userId, status, skip, take: limit }),
    countOrdersForUser({ userId, status }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

export const getOrderDetail = (orderId, user) =>
  findOrderForUser({ orderId, userId: user.id, isAdmin: user.role === "ADMIN" });

export const listDetailedOrders = (userId) => findDetailedOrders(userId);
export const payFromWallet = (orderId, user, input) => payOrder(orderId, user, input);
