/**
 * Hiển thị thẻ sản phẩm và giá trong danh sách; nhận dữ liệu và callback từ module sở hữu.
 */
import { Link } from "react-router-dom";
import { money, remaining } from "../../../shared/lib/format.js";
import { ApprovalMark, Badge, ProductImage, Symbol } from "../../../components/ui/index.js";

export default function AuctionCard({ savedIds, onSave, t, now, a, phase }) {
  return (
    <article className="lot-card group" key={a.id}>
      <div className="lot-image-wrap">
        <Link
          className="lot-image-link"
          to={`/product/${a.id}`}
          aria-label={`Xem chi tiết ${a.name}`}
        >
          <ProductImage className="lot-image" src={a.image} alt={a.name} />
          <ApprovalMark verified={a.quality_verified} />
          <span className="lot-badge">
            <Badge status={phase} />
          </span>
          <span className={`image-time ${phase === "ENDED" ? "countdown-ended" : ""}`}>
            <Symbol name="clock" size={14} />
            <span className="image-time-copy">
              <small>
                {phase === "SCHEDULED"
                  ? "Bắt đầu sau"
                  : phase === "ENDED"
                    ? "Đã kết thúc"
                    : "Kết thúc sau"}
              </small>
              <strong>
                {["ACTIVE", "SCHEDULED"].includes(phase)
                  ? remaining(phase === "SCHEDULED" ? a.start_time : a.end_time, now)
                  : "00:00:00"}
              </strong>
            </span>
          </span>
        </Link>
        <button
          className={`favorite-button ${savedIds.includes(a.id) ? "is-favorite" : ""}`}
          type="button"
          aria-label={`${savedIds.includes(a.id) ? "Bỏ lưu" : "Lưu"} ${a.name}`}
          aria-pressed={savedIds.includes(a.id)}
          onClick={() => onSave(a.id)}
        >
          <Symbol name="heart" size={18} />
        </button>
      </div>
      <div className="lot-details">
        <div className="lot-category">{t.categoryNames[a.category] || a.category}</div>
        <h3>
          <Link to={`/product/${a.id}`}>{a.name}</Link>
        </h3>
        <p className="lot-condition">{a.condition}</p>
        {a.location_label && (
          <p className="lot-location" title={a.location_label}>
            {a.distance_km != null
              ? Number(a.distance_km).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) +
                " km · "
              : ""}
            {a.location_label}
          </p>
        )}
        <div className="lot-card-footer">
          <div>
            <span className="bid-label">{a.bid_count ? "Giá hiện tại" : "Giá khởi điểm"}</span>
            <strong className="bid-amount" data-testid={`catalog-price-${a.id}`}>
              {money(a.current_price)}
            </strong>
            <span className="bid-count">{a.bid_count} lượt trả giá</span>
          </div>
          <Link className="bid-button found-card-action" to={`/product/${a.id}`}>
            {phase === "ACTIVE" ? "Tham gia" : "Xem phiên"}
          </Link>
        </div>
      </div>
    </article>
  );
}
