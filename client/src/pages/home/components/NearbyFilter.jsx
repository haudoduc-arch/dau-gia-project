/** Chọn tâm tìm kiếm và bán kính; chỉ áp dụng sau khi người dùng xác nhận. */
import { useState } from "react";
import { LocationPicker } from "../../../features/location/index.js";
export default function NearbyFilter({ value, onApply }) {
  const [location, setLocation] = useState(null),
    [radius, setRadius] = useState("10");
  const valid = location && Number(radius) >= 0.1 && Number(radius) <= 500;
  return (
    <details className="nearby-filter">
      <summary>Đấu giá quanh tôi {value ? "· Trong " + value.radiusKm + " km" : ""}</summary>
      <div className="nearby-filter-body">
        <LocationPicker value={location} onChange={setLocation} label="Tìm quanh vị trí" />
        <label className="radius-field">
          Bán kính mong muốn (km)
          <input
            type="number"
            min="0.1"
            max="500"
            step="0.1"
            value={radius}
            onChange={(e) => setRadius(e.target.value)}
          />
        </label>
        <div className="found-actions">
          <button
            type="button"
            className="found-button"
            disabled={!valid}
            onClick={() => onApply({ ...location, radiusKm: Number(radius) })}
          >
            Lọc quanh vị trí này
          </button>
          {value && (
            <button type="button" className="found-button secondary" onClick={() => onApply(null)}>
              Xóa lọc vị trí
            </button>
          )}
        </div>
        {value && (
          <p role="status">
            Trong {value.radiusKm} km quanh {value.label}
          </p>
        )}
        <small className="found-muted">
          Khoảng cách theo đường thẳng, không phải quãng đường di chuyển. Các sản phẩm chưa có tọa
          độ không xuất hiện trong bộ lọc này.
        </small>
      </div>
    </details>
  );
}
