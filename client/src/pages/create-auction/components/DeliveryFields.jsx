/**
 * Hiển thị ảnh và cách giao nhận; nhận dữ liệu và callback từ module sở hữu.
 */
import ImageUploader from "./ImageUploader.jsx";
import { LocationPicker } from "../../../features/location/index.js";
import { ProductImage } from "../../../components/ui/index.js";

export default function DeliveryFields({
  form,
  change,
  imageUrls,
  onUploaded,
  onBusyChange,
  uploading,
}) {
  return (
    <section className="found-panel">
      <h2>Ảnh & giao nhận</h2>
      <ImageUploader count={imageUrls.length} onUploaded={onUploaded} onBusyChange={onBusyChange} />
      <label>
        Hoặc dán URL ảnh — tối đa 8 ảnh, mỗi dòng một URL
        <textarea
          rows={3}
          maxLength={16000}
          disabled={uploading}
          value={form.images}
          placeholder="https://example.com/san-pham.jpg"
          onChange={(e) => change("images", e.target.value)}
        />
      </label>
      {imageUrls.length > 0 && (
        <div className="found-upload-previews">
          {imageUrls.slice(0, 8).map((src, i) => (
            <div key={src + i}>
              <ProductImage src={src} alt={`Ảnh ${i + 1}`} />
              <button
                type="button"
                className="found-link"
                disabled={uploading}
                onClick={() =>
                  change("images", imageUrls.filter((_, index) => index !== i).join("\n"))
                }
              >
                Bỏ ảnh
              </button>
            </div>
          ))}
        </div>
      )}
      <LocationPicker
        value={form.location}
        onChange={(location) => change("location", location)}
        label="Địa điểm giao nhận công khai"
      />
      <label>
        Thông tin giao nhận
        <textarea
          maxLength={4000}
          rows={3}
          value={form.shippingInfo}
          placeholder="Địa điểm giao nhận, thời gian hoặc phí dự kiến"
          onChange={(e) => change("shippingInfo", e.target.value)}
        />
      </label>
    </section>
  );
}
