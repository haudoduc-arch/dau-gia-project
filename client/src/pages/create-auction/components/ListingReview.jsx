/**
 * Hiển thị bước xem lại thông tin trước khi đăng bán; nhận dữ liệu và callback từ module sở hữu.
 */
import { money } from "../../../shared/lib/format.js";
import BadgeReview from "./BadgeReview.jsx";

export default function ListingReview({ categories, form, imageUrls }) {
  return (
    <section className="found-panel found-listing-review">
      <BadgeReview />
      <h2>{form.name}</h2>
      <p>{form.description}</p>
      <dl className="found-specs">
        <div>
          <dt>Xác minh chất lượng</dt>
          <dd>
            {form.qualityRequested
              ? "Đã yêu cầu admin kiểm tra (chưa có tick xanh)"
              : "Đăng bán thông thường"}
          </dd>
        </div>
        <div>
          <dt>Danh mục</dt>
          <dd>{categories.find((c) => c.id === form.categoryId)?.name}</dd>
        </div>
        <div>
          <dt>Tình trạng</dt>
          <dd>{form.condition}</dd>
        </div>
        <div>
          <dt>Giá khởi điểm</dt>
          <dd>{money(form.startingPrice)}</dd>
        </div>
        <div>
          <dt>Bước giá</dt>
          <dd>{money(form.customIncrement)}</dd>
        </div>
        <div>
          <dt>Tiền cọc</dt>
          <dd>{money(form.depositAmount)}</dd>
        </div>
        <div>
          <dt>Kết thúc</dt>
          <dd>{new Date(form.endTime).toLocaleString("vi-VN")}</dd>
        </div>
        <div>
          <dt>Địa điểm giao nhận</dt>
          <dd>{form.location?.label || "Chưa có vị trí"}</dd>
        </div>
        <div>
          <dt>Số ảnh</dt>
          <dd>{imageUrls.length}</dd>
        </div>
      </dl>
      <p>
        Kiểm tra thông tin trước khi gửi. Phiên sẽ chờ quản trị viên duyệt và có thể được hủy khi
        chưa có lượt trả giá.
      </p>
    </section>
  );
}
