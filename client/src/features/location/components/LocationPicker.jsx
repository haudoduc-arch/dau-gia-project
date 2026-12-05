/** Chọn một địa điểm bằng tìm kiếm hoặc GPS; không tìm tự động khi gõ. */
import { useId } from "react";
import { useLocationSearch } from "../hooks/useLocationSearch.js";
export function LocationPicker({ value, onChange, label = "Chọn vị trí", allowCurrent = true }) {
  const id = useId();
  const state = useLocationSearch(onChange);
  return (
    <div className="location-picker">
      <label htmlFor={id}>{label}</label>
      <div className="location-search-row">
        <input
          id={id}
          value={state.query}
          placeholder="Nhập phường, quận hoặc thành phố…"
          maxLength={200}
          onChange={(e) => state.setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              state.search();
            }
          }}
        />
        <button
          type="button"
          className="found-button secondary"
          disabled={state.busy}
          onClick={state.search}
        >
          {state.busy ? "Đang tìm…" : "Tìm địa điểm"}
        </button>
      </div>
      {allowCurrent && (
        <button type="button" className="found-link" disabled={state.busy} onClick={state.locate}>
          Dùng vị trí hiện tại
        </button>
      )}
      {state.error && (
        <p className="found-field-error" role="alert">
          {state.error}
        </p>
      )}
      {state.results.length > 0 && (
        <ul className="location-results" aria-label="Kết quả địa điểm">
          {state.results.map((item) => (
            <li key={item.id}>
              <button type="button" onClick={() => state.select(item)}>
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {value && (
        <div className="location-selected">
          <span>{value.label}</span>
          <button type="button" className="found-link" onClick={() => state.select(null)}>
            Bỏ chọn
          </button>
        </div>
      )}
      <small className="found-muted">
        Dữ liệu địa điểm ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap
        </a>
        . Vị trí sản phẩm là địa điểm giao nhận công khai.
      </small>
    </div>
  );
}
