/**
 * Hiển thị danh sách phiên trong dashboard; nhận dữ liệu và callback từ module sở hữu.
 */
import { Link } from "react-router-dom";
import { money, dateTime, phaseOf } from "../../../shared/lib/format.js";
import { Badge, Empty, ProductImage } from "../../../components/ui/index.js";

export default function AuctionList({ items, cancellable = false, open }) {
  return items.length ? (
    <div className="found-item-list">
      {items.map((a) => (
        <article className="found-item-row" key={a.id}>
          <Link className="found-row-image" to={`/product/${a.id}`}>
            <ProductImage src={a.image} alt={a.name} />
          </Link>
          <div className="found-row-body">
            <Link to={`/product/${a.id}`}>
              <h3>{a.name}</h3>
            </Link>
            <p>
              {a.category} · Kết thúc {dateTime(a.end_time)}
            </p>
            <Badge status={phaseOf(a)} />
          </div>
          <div className="found-row-end">
            <strong>{money(a.current_price)}</strong>
            <small>{a.bid_count} lượt trả giá</small>
            {cancellable && a.editable && (
              <Link className="found-link" to={"/create-auction?edit=" + a.id}>
                Sửa & gửi duyệt lại
              </Link>
            )}
            {cancellable && !a.bid_count && !["ENDED", "CANCELLED"].includes(phaseOf(a)) && (
              <button className="found-link danger" onClick={() => open("cancel", a)}>
                Hủy phiên
              </button>
            )}
          </div>
        </article>
      ))}
    </div>
  ) : (
    <Empty title="Chưa có phiên nào">Những sản phẩm bạn quan tâm sẽ xuất hiện ở đây.</Empty>
  );
}
