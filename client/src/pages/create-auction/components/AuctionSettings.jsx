/** Giá/cọc dùng cùng ô VND với ví; state vẫn giữ chuỗi số nguyên để gửi API. */
import ListingField from "./ListingField.jsx";
import { MoneyInput } from "../../../components/ui/index.js";
export default function AuctionSettings({ form, change }) {
  return (
    <section className="found-panel">
      <h2>Thiết lập phiên đấu giá</h2>
      <div className="found-form-grid">
        {[
          ["startingPrice", "Giá khởi điểm (VND)"],
          ["customIncrement", "Bước giá (VND)"],
          ["depositAmount", "Tiền đặt cọc (VND)"],
        ].map(([field, label]) => (
          <label key={field}>
            {label}
            <MoneyInput
              aria-label={label}
              value={form[field]}
              onValueChange={(value) => change(field, value)}
              min={field === "depositAmount" ? "0" : "1"}
              max={field === "depositAmount" ? form.startingPrice || "0" : "999999999999999"}
            />
          </label>
        ))}
      </div>
      <div className="found-form-grid">
        <ListingField
          field="startTime"
          label="Bắt đầu — bỏ trống để bắt đầu sau duyệt"
          form={form}
          change={change}
          type="datetime-local"
        />
        <ListingField
          field="endTime"
          label="Kết thúc"
          form={form}
          change={change}
          type="datetime-local"
          required
        />
      </div>
      <p className="found-footnote">
        Thời gian nhập theo múi giờ thiết bị, được chuyển sang UTC khi gửi máy chủ. Nếu hết hạn
        trước khi được duyệt, phiên sẽ không thể mở.
      </p>
    </section>
  );
}
