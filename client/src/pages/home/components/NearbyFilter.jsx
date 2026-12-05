/** Bộ lọc vị trí luôn hiển thị; chọn tâm và bán kính rồi áp dụng cùng bộ lọc sản phẩm. */
import { useState, useId } from "react";
import { LocationPicker } from "../../../features/location/index.js";
import { Symbol } from "../../../components/ui/index.js";
export default function NearbyFilter({ value, onApply }) {
  const [location, setLocation] = useState(null),
    [radius, setRadius] = useState("10");
  const headingId = useId();
  const valid = location && Number(radius) >= 0.1 && Number(radius) <= 500;
  return (
    <section className="nearby-filter" aria-labelledby={headingId}>
      <div className="nearby-filter-heading">
        <span className="nearby-filter-icon">
          <Symbol name="location" size={22} />
        </span>
        <div>
          <h3 id={headingId}>Đấu giá quanh tôi</h3>
          <p>Chọn địa điểm để tìm những món đồ gần bạn.</p>
        </div>
      </div>
      <div className="nearby-filter-body">
        <LocationPicker value={location} onChange={setLocation} label="Tìm quanh vị trí" />
        <div className="nearby-radius-panel">
          <label className="radius-field">
            Bán kính mong muốn (km)
            <input
              type="number"
              min="0.1"
              max="500"
              step="0.1"
              value={radius}
              onChange={(event) => setRadius(event.target.value)}
            />
          </label>
          <div className="radius-presets" aria-label="Bán kính gợi ý">
            {[1, 5, 10, 25, 50].map((km) => (
              <button
                key={km}
                type="button"
                aria-pressed={Number(radius) === km}
                onClick={() => setRadius(String(km))}
              >
                {km} km
              </button>
            ))}
          </div>
          <button
            type="button"
            className="found-button"
            disabled={!valid}
            onClick={() => onApply({ ...location, radiusKm: Number(radius) })}
          >
            Lọc quanh vị trí này
          </button>
          {value && (
            <button
              type="button"
              className="found-link"
              onClick={() => {
                onApply(null);
                setLocation(null);
              }}
            >
              Xóa lọc vị trí
            </button>
          )}
        </div>
        {value && (
          <p className="nearby-active" role="status">
            Đang tìm trong <strong>{value.radiusKm} km</strong> quanh {value.label}
          </p>
        )}
        <p className="nearby-filter-note">
          Khoảng cách theo đường thẳng. Sản phẩm chưa có vị trí sẽ không xuất hiện khi lọc theo bán
          kính.
        </p>
      </div>
    </section>
  );
}
