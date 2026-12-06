/**
 * Hiển thị giá, thời gian, trạng thái cọc và nút tham gia; nhận dữ liệu và callback từ module sở
 * hữu.
 */
import { Link } from "react-router-dom";
import { money, dateTime, remaining } from "../../../shared/lib/format.js";
import { Badge, Symbol } from "../../../components/ui/index.js";

export default function AuctionPanel({
  id,
  user,
  saved,
  onSave,
  a,
  connection,
  now,
  busy,
  phase,
  isOpen,
  minimum,
  step,
  liveLabel,
  openBid,
  disabled,
  bidText,
}) {
  return (
    <section className="product-information">
      <div className="product-category">
        {a.category} <span>·</span> Mã {id.slice(0, 8).toUpperCase()}
      </div>
      <h1>{a.name}</h1>
      {a.location_label && <p className="lot-location">Địa điểm giao nhận: {a.location_label}</p>}
      <div className="product-condition">{a.condition}</div>
      <div className="product-seller">
        <div className="seller-avatar">{a.seller?.[0]}</div>
        <div>
          <span>Đăng bán bởi</span>
          <strong>{a.seller}</strong>
        </div>
        {a.seller_verified && (
          <span className="seller-verified">
            <Symbol name="shield" size={14} /> Đã xác minh
          </span>
        )}
      </div>
      <p className="found-seller-meta">
        {a.sellerStats?.total_auctions || 0} phiên đã đăng · {a.sellerStats?.ended_auctions || 0}{" "}
        phiên hoàn tất
      </p>
      <div className="product-bid-panel">
        <div className="found-live-heading">
          <Badge status={phase} />
          <span className={`found-connection ${connection === "live" ? "is-live" : ""}`}>
            <span />
            {liveLabel}
          </span>
        </div>
        <div
          className={`product-countdown-panel ${isOpen && Date.parse(a.end_time) - now < 60000 ? "countdown-urgent" : ""}`}
        >
          <Symbol name="clock" size={23} />
          <span>
            <small>
              {phase === "SCHEDULED"
                ? "Bắt đầu sau"
                : isOpen
                  ? "Kết thúc sau"
                  : {
                      PENDING: "Chờ quản trị viên duyệt",
                      REJECTED: "Phiên chưa được duyệt",
                      CANCELLED: "Phiên đã hủy",
                    }[phase] || "Phiên đã kết thúc"}
            </small>
            <strong>
              {["ACTIVE", "SCHEDULED"].includes(phase)
                ? remaining(phase === "SCHEDULED" ? a.start_time : a.end_time, now)
                : {
                    PENDING: "Chờ duyệt",
                    REJECTED: "Từ chối",
                    CANCELLED: "Đã hủy",
                  }[phase] || "00:00:00"}
            </strong>
          </span>
        </div>
        <div className="product-bid-price">
          <span>{a.bid_count ? "Giá hiện tại" : "Giá khởi điểm"}</span>
          <strong data-testid="current-price">{money(a.current_price)}</strong>
          <small>
            {a.bid_count} lượt trả giá · Bước giá {money(step)}
          </small>
        </div>
        {a.isLeading && (
          <div className="found-inline-success">
            <Symbol name="check" />
            {phase === "ENDED" ? "Bạn đã thắng phiên này." : "Bạn đang dẫn đầu phiên."}
          </div>
        )}
        {a.participation && (
          <p className="found-participation">
            <Badge status={a.participation.status} /> {money(a.participation.amount)}
          </p>
        )}
        <button className="product-bid-button" disabled={disabled} onClick={openBid}>
          {busy ? "Đang kiểm tra…" : bidText}
        </button>
        {isOpen && (
          <p className="bid-helper">
            Giá hợp lệ tiếp theo: <strong>{money(minimum)}</strong>
          </p>
        )}
        {user && !user.emailVerified && ["ACTIVE", "SCHEDULED"].includes(phase) && (
          <p className="found-muted">
            Bạn cần <Link to="/profile?tab=account">xác thực email</Link> trước khi thanh toán nếu
            thắng phiên.
          </p>
        )}
        {user && !user.verified && (
          <Link className="found-link" to="/profile?tab=account">
            Xem trạng thái xác minh tài khoản
          </Link>
        )}
        <button
          className={`save-product-button ${saved ? "is-favorite" : ""}`}
          onClick={() => onSave(id)}
        >
          <Symbol name="heart" size={17} />
          {saved ? "Đã lưu sản phẩm" : "Lưu sản phẩm"}
        </button>
        <dl className="found-specs compact">
          <div>
            <dt>Tiền đặt cọc</dt>
            <dd>{money(a.deposit_amount)}</dd>
          </div>
          <div>
            <dt>Bắt đầu</dt>
            <dd>{dateTime(a.start_time)}</dd>
          </div>
          <div>
            <dt>Kết thúc</dt>
            <dd>{dateTime(a.end_time)}</dd>
          </div>
        </dl>
        {a.order && (
          <div className="found-order-callout">
            <Badge status={a.order.status} />
            <p>Giá thắng {money(a.order.total_amount)}</p>
            {a.order.status === "PENDING_PAYMENT" && (
              <p>Hạn thanh toán: {dateTime(a.order.payment_deadline)}</p>
            )}
            <Link className="found-button" to="/profile?tab=orders">
              Xem đơn hàng
            </Link>
          </div>
        )}
        {a.editable && (
          <Link className="found-button secondary" to={"/create-auction?edit=" + id}>
            Sửa & gửi duyệt lại
          </Link>
        )}
        {a.reviews?.length > 0 && (
          <div className="found-review-note">
            <strong>Kết quả duyệt</strong>
            <p>{a.reviews[0].reason}</p>
          </div>
        )}
      </div>
    </section>
  );
}
