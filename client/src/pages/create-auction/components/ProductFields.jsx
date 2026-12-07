/**
 * Hiển thị thông tin và mô tả sản phẩm; nhận dữ liệu và callback từ module sở hữu.
 */
import ListingField from "./ListingField.jsx";

export default function ProductFields({ categories, form, change }) {
  return (
    <section className="found-panel">
      <h2>Thông tin sản phẩm</h2>
      <div className="quality-request-panel">
        <label className="found-consent">
          <input
            type="checkbox"
            checked={Boolean(form.qualityRequested)}
            onChange={(e) => change("qualityRequested", e.target.checked)}
          />
          Sản phẩm chất lượng — yêu cầu admin xác minh
        </label>
        <p className="found-muted">
          Tích ô này để gửi yêu cầu. Sản phẩm chỉ có tick xanh sau khi admin xác minh chất lượng
          riêng; duyệt đăng bán thông thường không cấp tick.
        </p>
      </div>
      {
        <ListingField
          field={"name"}
          label={"Tên sản phẩm"}
          form={form}
          change={change}
          {...{
            required: true,
            maxLength: 200,
          }}
        />
      }
      <div className="found-form-grid">
        <label>
          Danh mục
          <select
            required
            value={form.categoryId}
            onChange={(e) => change("categoryId", e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {
          <ListingField
            field={"condition"}
            label={"Tình trạng"}
            form={form}
            change={change}
            {...{
              required: true,
              maxLength: 100,
              placeholder: "Ví dụ: Đã sử dụng, còn tốt",
            }}
          />
        }
      </div>
      <label>
        Mô tả chi tiết
        <textarea
          aria-label="Mô tả chi tiết"
          required
          maxLength={20000}
          rows={5}
          value={form.description}
          onChange={(e) => change("description", e.target.value)}
        />
      </label>
      <label>
        Câu chuyện sản phẩm
        <textarea
          aria-label="Câu chuyện sản phẩm"
          maxLength={10000}
          rows={3}
          value={form.story}
          onChange={(e) => change("story", e.target.value)}
        />
      </label>
      <div className="found-form-grid">
        {<ListingField field={"material"} label={"Chất liệu"} form={form} change={change} />}
        {<ListingField field={"dimensions"} label={"Kích thước"} form={form} change={change} />}
        {<ListingField field={"origin"} label={"Xuất xứ"} form={form} change={change} />}
        {
          <ListingField
            field={"includes"}
            label={"Phụ kiện kèm theo"}
            form={form}
            change={change}
            {...{ maxLength: 1000 }}
          />
        }
      </div>
    </section>
  );
}
