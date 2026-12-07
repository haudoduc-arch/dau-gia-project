/**
 * Hiển thị phần đơn mua/bán trong dashboard.
 */
import EmailVerificationRequired from "../../../components/ui/EmailVerificationRequired.jsx";
import { useState } from "react";
import OrderDeliveryDialog from "./OrderDeliveryDialog.jsx";
import OrderFundsStatus from "./OrderFundsStatus.jsx";
import { Link } from "react-router-dom";
import { money, dateTime, statusLabels } from "../../../shared/lib/format.js";
import { Badge, Empty, ProductImage } from "../../../components/ui/index.js";

export default function OrdersTab({ user, data, open, refresh }) {
  const [delivery, setDelivery] = useState(null);
  return (
    <div className="found-panel">
      <h2>Đơn hàng đấu giá</h2>
      {(!user.emailVerified || (user.role !== "ADMIN" && !user.verified)) &&
        data.orders.some((o) => o.buyer_id === user.id && o.status === "PENDING_PAYMENT") && (
          <EmailVerificationRequired user={user} action="thanh toán đơn thắng đấu giá" />
        )}
      {delivery && (
        <OrderDeliveryDialog
          order={delivery}
          user={user}
          onClose={() => setDelivery(null)}
          onChanged={refresh}
        />
      )}
      {data.orders.length ? (
        <div className="found-item-list">
          {data.orders.map((o) => (
            <article key={o.id} className="found-order-card">
              <div className="found-item-row">
                <Link className="found-row-image" to={`/product/${o.auction_id}`}>
                  <ProductImage src={o.image} alt={o.name} />
                </Link>
                <div className="found-row-body">
                  <small>
                    {o.buyer_id === user.id ? "ĐƠN MUA" : "ĐƠN BÁN"} ·{" "}
                    {o.id.slice(0, 8).toUpperCase()}
                  </small>
                  <Link to={`/product/${o.auction_id}`}>
                    <h3>{o.name}</h3>
                  </Link>
                  <Badge status={o.status} />
                </div>
                <strong>{money(o.total_amount)}</strong>
              </div>
              <div className="found-order-meta">
                <span>Người bán: {o.seller}</span>
                <span>Người mua: {o.buyer}</span>
                <span>
                  Cọc: {money(o.deposit_amount)} ·{" "}
                  {statusLabels[o.deposit_status] || "Không có cọc"}
                </span>
              </div>
              <OrderFundsStatus order={o} />
              {o.status === "PAID" && (
                <div className="found-actions">
                  <Badge status={o.delivery_status}>
                    {
                      {
                        AWAITING_DETAILS: "Chờ thông tin nhận hàng",
                        READY: "Sẵn sàng giao",
                        SHIPPED: "Đang giao",
                        DELIVERED: "Đã nhận hàng",
                      }[o.delivery_status]
                    }
                  </Badge>
                  <button className="found-button secondary" onClick={() => setDelivery(o)}>
                    Chi tiết giao nhận
                  </button>
                </div>
              )}
              {o.status === "PENDING_PAYMENT" && (
                <p className="found-payment-deadline">
                  Hạn thanh toán: {dateTime(o.payment_deadline)}
                </p>
              )}
              {o.buyer_id === user.id && o.status === "PENDING_PAYMENT" && (
                <button
                  className="found-button"
                  disabled={!user.emailVerified || (user.role !== "ADMIN" && !user.verified)}
                  onClick={() => open("pay", o)}
                >
                  Thanh toán phần còn lại{" "}
                  {money(Number(o.total_amount) - Number(o.deposit_amount || 0))}
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <Empty title="Chưa có đơn hàng">
          Đơn sẽ được tạo khi phiên kết thúc và có người thắng.
        </Empty>
      )}
    </div>
  );
}
