/** Cửa sổ gửi email trước thanh toán; không còn nút trả tiền trực tiếp bỏ qua link. */
import { Modal } from "../../../components/ui/index.js";
import { money } from "../../../shared/lib/format.js";
import { usePaymentEmail } from "../hooks/usePaymentEmail.js";
export default function PaymentEmailDialog({ order, wallet, onClose }) {
  const s = usePaymentEmail(order.id);
  return (
    <Modal title="Xác nhận thanh toán qua email" busy={s.busy} onClose={onClose}>
      <h3>{order.name}</h3>
      <dl className="found-specs">
        <div>
          <dt>Giá thắng</dt>
          <dd>{money(order.total_amount)}</dd>
        </div>
        <div>
          <dt>Cọc đã giữ</dt>
          <dd>{money(order.deposit_amount)}</dd>
        </div>
        <div>
          <dt>Còn thanh toán</dt>
          <dd>
            <strong>{money(Number(order.total_amount) - Number(order.deposit_amount || 0))}</strong>
          </dd>
        </div>
        <div>
          <dt>Số dư khả dụng</dt>
          <dd>{money(wallet.balance)}</dd>
        </div>
      </dl>
      <p>
        Mỗi đơn cần xác nhận bằng link email mới. Link có hiệu lực tối đa 10 phút; gửi lại sẽ hủy
        link cũ. Mở link chưa tự trừ tiền.
      </p>
      {s.sent && (
        <p className="found-notice" role="status">
          Hãy kiểm tra hộp thư và thư rác. Mở link trên trình duyệt đã đăng nhập tài khoản mua hàng,
          kiểm tra đơn rồi xác nhận thanh toán.
        </p>
      )}
      {s.error && (
        <p className="found-field-error" role="alert">
          {s.error}
        </p>
      )}
      <div className="found-actions">
        <button className="found-button secondary" disabled={s.busy} onClick={onClose}>
          Để sau
        </button>
        <button className="found-button" disabled={s.busy || s.remaining > 0} onClick={s.send}>
          {s.busy
            ? "Đang gửi…"
            : s.remaining > 0
              ? "Gửi lại sau " + s.remaining + " giây"
              : s.sent
                ? "Gửi lại email thanh toán"
                : "Gửi email xác nhận thanh toán"}
        </button>
      </div>
    </Modal>
  );
}
