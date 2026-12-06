/** Chi tiết giao nhận riêng của trang đơn: địa chỉ, vận chuyển và lịch sử; không yêu cầu API hãng giao hàng. */
import { Modal, Badge, Loading, ErrorState } from "../../../components/ui/index.js";
import { dateTime } from "../../../shared/lib/format.js";
import { useOrderDelivery } from "../hooks/useOrderDelivery.js";
const labels = {
  AWAITING_DETAILS: "Chờ thông tin nhận hàng",
  READY: "Sẵn sàng giao",
  SHIPPED: "Đang giao",
  DELIVERED: "Đã nhận hàng",
};
export default function OrderDeliveryDialog({ order, user, onClose, onChanged }) {
  const state = useOrderDelivery(order.id, onChanged),
    o = state.data,
    buyer = user.id === order.buyer_id;
  return (
    <Modal title="Giao nhận đơn hàng" wide busy={state.busy} onClose={onClose}>
      <div className="found-section-heading">
        <h3>{order.name}</h3>
        <button type="button" className="found-link" disabled={state.busy} onClick={state.load}>
          Làm mới giao nhận
        </button>
      </div>
      {state.error && <ErrorState message={state.error} onRetry={state.load} />}
      {!o ? (
        <Loading />
      ) : (
        <>
          <Badge status={o.delivery_status}>{labels[o.delivery_status]}</Badge>
          <p className="found-muted">
            Đơn đã thanh toán. Các bước giao nhận không trừ tiền hoặc chuyển thêm tiền.
          </p>
          {buyer && ["AWAITING_DETAILS", "READY"].includes(o.delivery_status) ? (
            <form className="found-form" onSubmit={(e) => state.submit("ADDRESS", e)}>
              <label>
                Tên người nhận
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  autoComplete="name"
                  value={state.form.recipientName}
                  onChange={(e) => state.change("recipientName", e.target.value)}
                />
              </label>
              <label>
                Số điện thoại nhận hàng
                <input
                  type="tel"
                  required
                  minLength={8}
                  maxLength={32}
                  autoComplete="tel"
                  value={state.form.recipientPhone}
                  onChange={(e) => state.change("recipientPhone", e.target.value)}
                />
              </label>
              <label>
                Địa chỉ nhận hàng
                <textarea
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={3}
                  autoComplete="street-address"
                  value={state.form.address}
                  onChange={(e) => state.change("address", e.target.value)}
                />
              </label>
              <button className="found-button" disabled={state.busy}>
                {state.busy ? "Đang lưu…" : "Lưu thông tin nhận hàng"}
              </button>
            </form>
          ) : (
            <dl className="found-specs">
              <div>
                <dt>Người nhận</dt>
                <dd>{o.recipient_name || "Chưa cung cấp"}</dd>
              </div>
              <div>
                <dt>Điện thoại</dt>
                <dd>{o.recipient_phone || "Chưa cung cấp"}</dd>
              </div>
              <div>
                <dt>Địa chỉ</dt>
                <dd>{o.delivery_address || "Chờ người mua cung cấp"}</dd>
              </div>
            </dl>
          )}
          {!buyer && o.delivery_status === "READY" && (
            <form className="found-form" onSubmit={(e) => state.submit("SHIP", e)}>
              <label>
                Đơn vị / cách giao hàng
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Ví dụ: Giao trực tiếp"
                  value={state.form.carrier}
                  onChange={(e) => state.change("carrier", e.target.value)}
                />
              </label>
              <label>
                Mã vận đơn (nếu có)
                <input
                  maxLength={100}
                  value={state.form.trackingCode}
                  onChange={(e) => state.change("trackingCode", e.target.value)}
                />
              </label>
              <button className="found-button" disabled={state.busy}>
                Xác nhận đã gửi hàng
              </button>
            </form>
          )}
          {o.carrier && (
            <p>
              Giao qua: <strong>{o.carrier}</strong>
              {o.tracking_code ? " · Mã vận đơn: " + o.tracking_code : ""}
            </p>
          )}
          {buyer && o.delivery_status === "SHIPPED" && (
            <div className="found-notice">
              <p>Chỉ xác nhận khi bạn đã nhận được hàng.</p>
              <button
                className="found-button"
                disabled={state.busy}
                onClick={() => state.submit("RECEIVE")}
              >
                Tôi đã nhận hàng
              </button>
            </div>
          )}
          <h3>Lịch sử giao nhận</h3>
          {o.events.length ? (
            <ol className="delivery-history">
              {o.events.map((event) => (
                <li key={event.id}>
                  <strong>{labels[event.status]}</strong>
                  <p>{event.note}</p>
                  <small>
                    {event.actor} · {dateTime(event.created_at)}
                  </small>
                </li>
              ))}
            </ol>
          ) : (
            <p className="found-muted">Chưa có cập nhật giao nhận.</p>
          )}
          <p className="found-footnote">
            Thông tin nhận hàng chỉ dành cho các bên của đơn và quản trị viên được phép đối chiếu.
          </p>
        </>
      )}
    </Modal>
  );
}
