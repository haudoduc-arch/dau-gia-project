/**
 * Nhận dữ liệu và trả HTTP cho đơn mua/bán và thanh toán sau đấu giá; việc kiểm quyền được thực
 * hiện tại route.
 */
import { getOrderDetail, getUserOrders } from "../services/order.service.js";
import { sendError, sendInternalError } from "../utils/api-response.js";
import { isUuid, parsePagination } from "../utils/request-validation.js";
import { endpoint } from "../utils/endpoint.js";
import { uuid } from "../validators/common.validator.js";
import { listDetailedOrders, payFromWallet } from "../services/order.service.js";
import { z } from "zod";
import { orderPaymentEmail } from "../services/order-payment-email.service.js";

const emailTicket = z.string().regex(/^[a-f0-9]{64}$/);
const paymentInput = z.object({ token: emailTicket });
const emailConfirmation = paymentInput.extend({ oobCode: z.string().min(10).max(2048) });
/** Gửi email gắn đúng đơn; API không trả bí mật nằm trong link. */
export const requestPaymentEmail = endpoint((req) =>
  orderPaymentEmail.send(uuid.parse(req.params.orderId), req.user.id),
);
/** Đọc số tiền và trạng thái vé sau khi người mua mở thư; không tự xác nhận hoặc chuyển tiền. */
export const paymentEmailDetails = endpoint((req) =>
  orderPaymentEmail.details(
    uuid.parse(req.params.orderId),
    req.user.id,
    paymentInput.parse(req.body).token,
  ),
);
/** Tiêu thụ mã Firebase ở BE; ID token cũ hoặc cờ emailVerified không thay thế bước này. */
export const confirmPaymentEmail = endpoint((req) =>
  orderPaymentEmail.confirm(
    uuid.parse(req.params.orderId),
    req.user.id,
    emailConfirmation.parse(req.body),
  ),
);

const ORDER_STATUSES = new Set(["PENDING_PAYMENT", "PAID", "EXPIRED", "CANCELLED"]);

const requireAuthenticatedUser = (req, res) => {
  // Auth middleware is expected to attach the authenticated database user as req.user.
  if (!isUuid(req.user?.id)) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
    return null;
  }
  return { id: req.user.id, role: req.user.role };
};

export const getOrders = async (req, res) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;

  const pagination = parsePagination(req.query);
  if (pagination.error) {
    return sendError(res, 400, "BAD_REQUEST", pagination.error, pagination.details);
  }

  let status;
  if (req.query.status !== undefined) {
    if (typeof req.query.status !== "string" || !ORDER_STATUSES.has(req.query.status)) {
      const error = `status must be one of: ${[...ORDER_STATUSES].join(", ")}.`;
      return sendError(res, 400, "BAD_REQUEST", error, { status: error });
    }
    status = req.query.status;
  }

  try {
    const data = await getUserOrders(user.id, { ...pagination, status });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return sendInternalError(res, error, "list user orders");
  }
};

/**
 * GET /api/orders/:orderId: Xem một đơn hàng nếu có quyền truy cập.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const getOrderById = async (req, res) => {
  const user = requireAuthenticatedUser(req, res);
  if (!user) return;

  const { orderId } = req.params;
  if (!isUuid(orderId)) {
    return sendError(res, 400, "BAD_REQUEST", "orderId must be a valid UUID.", {
      orderId: "Invalid UUID format.",
    });
  }

  try {
    const order = await getOrderDetail(orderId, user);
    if (!order) return sendError(res, 404, "ORDER_NOT_FOUND", "Order not found.");
    return res.status(200).json({ success: true, data: order });
  } catch (error) {
    return sendInternalError(res, error, "get order");
  }
};

/**
 * GET /api/orders: Xem đơn mua và đơn bán của chính tài khoản.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const detailedOrders = endpoint((req) => listDetailedOrders(req.user.id));
/**
 * POST /api/orders/:orderId/pay: Người thắng trả đơn bằng ví; trừ cọc và phần còn lại đúng một
 * lần.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const payWithWallet = endpoint((req) =>
  payFromWallet(uuid.parse(req.params.orderId), req.user, paymentInput.parse(req.body)),
);
