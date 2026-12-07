/** Trang riêng nhận email Firebase, giữ đúng khung Found và hiển thị tiền trước khi trả. */
import { Link } from "react-router-dom";
import { money, dateTime } from "../../shared/lib/format.js";
import { usePaymentConfirmation } from "./hooks/usePaymentConfirmation.js";
export default function PaymentConfirmation({ user, ready, raw }) {
  const s = usePaymentConfirmation(user, raw);
  return (
    <div className="found-page found-recovery-page">
      <section className="found-panel">
        <div className="eyebrow">ĐƠN HÀNG ĐẤU GIÁ</div>
        <h1>Xác nhận thanh toán</h1>
        {!ready ? (
          <p>Đang kiểm tra tài khoản…</p>
        ) : !s.link ? (
          <p className="found-field-error">
            Link chưa đầy đủ. Hãy mở email mới nhất hoặc gửi lại từ Đơn hàng.
          </p>
        ) : !user ? (
          <>
            <p>Đăng nhập đúng tài khoản mua hàng để xem và xác nhận đơn. Mở link chưa trừ tiền.</p>
            <Link className="found-button" to="/login" state={{ from: raw }}>
              Đăng nhập để tiếp tục
            </Link>
          </>
        ) : s.done ? (
          <p className="found-notice" role="status">
            Thanh toán thành công. Bạn có thể cập nhật thông tin nhận hàng tại Đơn hàng.
          </p>
        ) : (
          <>
            {s.info && (
              <>
                <h2>{s.info.name}</h2>
                <dl className="found-specs">
                  <div>
                    <dt>Giá thắng</dt>
                    <dd>{money(s.info.totalAmount)}</dd>
                  </div>
                  <div>
                    <dt>Cọc đã giữ</dt>
                    <dd>{money(s.info.depositAmount)}</dd>
                  </div>
                  <div>
                    <dt>Còn thanh toán</dt>
                    <dd>
                      <strong>
                        {money(Number(s.info.totalAmount) - Number(s.info.depositAmount))}
                      </strong>
                    </dd>
                  </div>
                  <div>
                    <dt>Số dư khả dụng</dt>
                    <dd>{money(s.info.balance)}</dd>
                  </div>
                  <div>
                    <dt>Link hết hạn</dt>
                    <dd>{dateTime(s.info.expiresAt)}</dd>
                  </div>
                </dl>
                <p>
                  Hệ thống chỉ khấu trừ ví khi bạn bấm xác nhận thanh toán. Tiền được giữ tới khi
                  bạn xác nhận đã nhận hàng rồi mới cộng cho người bán. Đây là ví thử nghiệm của đồ
                  án.
                </p>
                {s.info.emailVerified ? (
                  <button className="found-button" disabled={s.busy} onClick={s.pay}>
                    {s.busy ? "Đang thanh toán…" : "Xác nhận thanh toán"}
                  </button>
                ) : (
                  <button
                    className="found-button"
                    disabled={s.busy || !s.link.oobCode}
                    onClick={s.verify}
                  >
                    {s.busy ? "Đang kiểm tra…" : "Xác nhận email của đơn này"}
                  </button>
                )}
                {!s.info.emailVerified && !s.link.oobCode && (
                  <p className="found-field-error">
                    Thiếu mã Firebase. Hãy mở link đầy đủ trong email mới nhất.
                  </p>
                )}
              </>
            )}
            {s.error && (
              <p className="found-field-error" role="alert">
                {s.error}
              </p>
            )}
            {s.busy && !s.info && <p>Đang tải thông tin đơn…</p>}
          </>
        )}
        <div className="found-actions">
          <Link className="found-button secondary" to="/profile?tab=orders">
            Về Đơn hàng
          </Link>
        </div>
      </section>
    </div>
  );
}
