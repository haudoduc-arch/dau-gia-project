/** Bộ lọc/phân trang quản trị gọi BE; hủy phản hồi cũ và tải lại khi có quyết định duyệt/xác minh. */
import { useCallback, useEffect, useReducer } from "react";
import { dashboardApi } from "../api.js";
import { actions, reducer } from "../duck.js";
export function useAdminList(kind) {
  const initial = { search: "", filter: kind === "users" ? "ALL" : "PENDING", time: "ALL" };
  const [state, dispatch] = useReducer(reducer, {
    draft: initial,
    filters: initial,
    page: 1,
    data: null,
    error: "",
    loading: true,
  });
  const set = useCallback((key, value) => dispatch(actions.setField(key, value)), []);
  const { filters, page } = state;
  const load = useCallback(
    async (signal) => {
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "20",
          search: filters.search,
          [kind === "users" ? "verified" : "approval"]: filters.filter,
          time: filters.time,
        });
        const data = await dashboardApi.adminList(kind, params, signal);
        if (!signal?.aborted) {
          set("data", data);
          set("error", "");
        }
      } catch (e) {
        if (!signal?.aborted) set("error", e.message);
      } finally {
        if (!signal?.aborted) set("loading", false);
      }
    },
    [kind, filters, page, set],
  );
  useEffect(() => {
    const abort = new AbortController();
    set("loading", true);
    load(abort.signal);
    const refresh = () => load(abort.signal);
    const timer = setInterval(refresh, 10000);
    window.addEventListener("auction:admin-changed", refresh);
    return () => {
      abort.abort();
      clearInterval(timer);
      window.removeEventListener("auction:admin-changed", refresh);
    };
  }, [load, set]);
  return {
    ...state,
    change: (key, value) => set("draft", (draft) => ({ ...draft, [key]: value })),
    apply: (event) => {
      event.preventDefault();
      set("filters", state.draft);
      set("page", 1);
    },
    clear: () => {
      set("draft", initial);
      set("filters", initial);
      set("page", 1);
    },
    setPage: (value) => set("page", value),
    refresh: () => load(),
  };
}
