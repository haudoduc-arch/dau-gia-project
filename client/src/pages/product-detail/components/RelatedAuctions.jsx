/**
 * Hiển thị các phiên cùng danh mục; nhận dữ liệu và callback từ module sở hữu.
 */
import { Link } from "react-router-dom";
import { money } from "../../../shared/lib/format.js";
import { ApprovalMark, ProductImage } from "../../../components/ui/index.js";

export default function RelatedAuctions({ a }) {
  return (
    <section className="found-related">
      <div className="found-section-heading">
        <h2>
          Có thể bạn cũng thích<span className="title-period">.</span>
        </h2>
        <Link className="found-link" to="/#auctions">
          Khám phá thêm
        </Link>
      </div>
      <div className="found-related-grid">
        {a.related.map((item) => (
          <Link className="found-related-card" key={item.id} to={`/product/${item.id}`}>
            <div>
              <ProductImage src={item.image} alt={item.name} />
            </div>
            <small>{item.category}</small>
            <h3>
              {item.name} <ApprovalMark status={item.approval_status} />
            </h3>
            <strong>{money(item.current_price)}</strong>
          </Link>
        ))}
      </div>
    </section>
  );
}
