/** Tra địa điểm theo thao tác, bỏ kết quả cũ khi có lượt tìm mới và xin GPS khi được bấm. */
import { useReducer, useRef } from "react";
import { actions, reducer } from "../duck.js";
import { locationApi } from "../api.js";
export function useLocationSearch(onChange) {
  const [state, dispatch] = useReducer(reducer, { query: "", results: [], busy: false, error: "" });
  const version = useRef(0);
  const set = (key, value) => dispatch(actions.setField(key, value));
  async function search() {
    const current = ++version.current;
    if (state.query.trim().length < 3) {
      set("error", "Nhập ít nhất 3 ký tự để tìm địa điểm.");
      return;
    }
    set("busy", true);
    set("error", "");
    set("results", []);
    try {
      const result = await locationApi.search(state.query.trim());
      if (current !== version.current) return;
      set("results", result);
      if (!result.length) set("error", "Chưa tìm thấy địa điểm. Thử thêm tên quận, thành phố.");
    } catch (e) {
      if (current === version.current) set("error", e.message);
    } finally {
      if (current === version.current) set("busy", false);
    }
  }
  function select(value) {
    ++version.current;
    set("results", []);
    set("busy", false);
    set("error", "");
    onChange(value);
  }
  function locate() {
    if (!navigator.geolocation) {
      set("error", "Trình duyệt không hỗ trợ vị trí. Hãy tìm địa điểm bằng tên.");
      return;
    }
    const current = ++version.current;
    set("busy", true);
    set("results", []);
    set("error", "");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (current !== version.current) return;
        select({
          label:
            "Vị trí hiện tại (" +
            coords.latitude.toFixed(4) +
            ", " +
            coords.longitude.toFixed(4) +
            ")",
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
      },
      () => {
        if (current !== version.current) return;
        set("busy", false);
        set("error", "Chưa lấy được vị trí. Cho phép truy cập vị trí hoặc nhập địa điểm để tìm.");
      },
      { timeout: 12000, maximumAge: 60000, enableHighAccuracy: false },
    );
  }
  return {
    ...state,
    setQuery: (query) => {
      ++version.current;
      set("query", query);
      set("results", []);
      set("busy", false);
      onChange(null);
    },
    search,
    select,
    locate,
  };
}
