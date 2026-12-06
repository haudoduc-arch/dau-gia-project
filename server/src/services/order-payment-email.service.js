/** Gửi link có vé bí mật chỉ tới hộp thư; xác nhận email chưa tự trừ tiền hoặc cấp phiên đăng nhập. */
import { transaction, one } from "../config/database.js";
import { fail } from "../utils/domain-error.js";
import { firebaseConfiguration } from "./firebase-token.service.js";
import { firebasePaymentEmail } from "./firebase-payment-email.service.js";
import {
  payableOrder,
  paymentBuyer,
  paymentTicket,
  reservePaymentEmail,
  markPaymentEmailSent,
  revokePaymentEmail,
} from "../repositories/order-payment-email.repository.js";

export function createOrderPaymentEmail({ gateway = firebasePaymentEmail } = {}) {
  return {
    async send(orderId, userId) {
      if (!firebaseConfiguration().enabled)
        fail(503, "Xác nhận thanh toán qua email đang tạm tắt.");
      const ticket = await reservePaymentEmail(orderId, userId);
      try {
        const url = new URL(
          "/payment-confirmation",
          process.env.FRONTEND_URL || "http://localhost:5173",
        );
        url.searchParams.set("orderId", orderId);
        url.searchParams.set("token", ticket.token);
        await gateway.send(ticket.email, url.toString());
        await markPaymentEmailSent(ticket.id);
      } catch (error) {
        await revokePaymentEmail(ticket.id);
        throw error;
      }
      // Tuyệt đối không trả token/continueUrl: nếu trả thì người có session có thể bỏ qua hộp thư.
      return { email: ticket.email, expiresAt: ticket.expires_at, retryAfterSeconds: 60 };
    },
    async details(orderId, userId, token) {
      return transaction(async (db) => {
        const order = await payableOrder(db, orderId, userId);
        const user = await paymentBuyer(db, userId);
        const ticket = await paymentTicket(db, order, user, token);
        const info = await one(
          db,
          `SELECT p.name,d.amount AS deposit_amount,w.balance FROM auctions a JOIN products p ON p.id=a.product_id JOIN wallets w ON w.user_id=$2 LEFT JOIN deposits d ON d.auction_id=a.id AND d.user_id=$2 AND d.status='HELD' WHERE a.id=$1`,
          [order.auction_id, userId],
        );
        return {
          orderId,
          name: info.name,
          totalAmount: order.total_amount,
          depositAmount: info.deposit_amount || "0",
          balance: info.balance,
          emailVerified: !!ticket.verified_at,
          expiresAt: ticket.expires_at,
        };
      });
    },
    async confirm(orderId, userId, input) {
      return transaction(async (db) => {
        const order = await payableOrder(db, orderId, userId);
        const user = await paymentBuyer(db, userId);
        const ticket = await paymentTicket(db, order, user, input.token);
        if (ticket.verified_at) return { emailVerified: true };
        const identity = await gateway.confirm(user.email, input.oobCode);
        const linked = await one(
          db,
          "SELECT provider_user_id FROM auth_identities WHERE user_id=$1 AND provider=$2",
          [userId, "firebase:" + firebaseConfiguration().projectId],
        );
        if (
          !linked ||
          linked.provider_user_id !== identity.uid ||
          identity.email !== user.email ||
          !identity.verified
        )
          fail(403, "Liên kết email không thuộc tài khoản thanh toán hiện tại.");
        // Google đã tiêu thụ code; vẫn kiểm giờ DB sau lần gọi mạng trước khi ghi xác nhận.
        const result = await one(
          db,
          "UPDATE order_payment_confirmations SET verified_at=clock_timestamp() WHERE id=$1 AND expires_at>clock_timestamp() RETURNING id",
          [ticket.id],
        );
        if (!result) fail(403, "Link đã hết hạn. Hãy yêu cầu email mới.");
        return { emailVerified: true };
      });
    },
  };
}
export const orderPaymentEmail = createOrderPaymentEmail();
