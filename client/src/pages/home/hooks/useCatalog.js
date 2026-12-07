/**
 * Tải danh sách theo bộ lọc và lắng nghe cập nhật của những phiên đang hiển thị.
 */
import { homeApi } from "../api.js";
import { useCallback, useEffect, useRef, useReducer } from "react";
import { io } from "socket.io-client";
import { API_URL } from "../../../shared/api/client.js";
import { phaseOf } from "../../../shared/lib/format.js";
import { distanceKm } from "../../../features/location/distance.js";
import { actions, reducer } from "../duck.js";

export function useCatalog({
  user,

  savedOnly,
}) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    categories: [],
    category: "",
    nearby: null,
    qualityOnly: false,
    filterRevision: 0,
    status: "ALL",
    sort: "ending",
    search: "",
    query: "",
    page: 1,
    data: null,
    loading: true,
    error: "",
    now: (() => Date.now())(),
  }));
  const {
    categories,
    category,
    status,
    sort,
    search,
    query,
    page,
    data,
    loading,
    error,
    now,
    nearby,
    qualityOnly,
  } = state;
  const setCategories = useCallback(
    (payload) => dispatch(actions.setField("categories", payload)),
    [],
  );
  const setQualityOnly = useCallback(
    (value) => dispatch(actions.setField("qualityOnly", value)),
    [],
  );
  const setCategory = useCallback((payload) => dispatch(actions.setField("category", payload)), []);
  const setStatus = useCallback((payload) => dispatch(actions.setField("status", payload)), []);
  const setSort = useCallback((payload) => dispatch(actions.setField("sort", payload)), []);
  const setSearch = useCallback((payload) => dispatch(actions.setField("search", payload)), []);
  const setQuery = useCallback((payload) => dispatch(actions.setField("query", payload)), []);
  const setPage = useCallback((payload) => dispatch(actions.setField("page", payload)), []);
  const setData = useCallback((payload) => dispatch(actions.setField("data", payload)), []);
  const setLoading = useCallback((payload) => dispatch(actions.setField("loading", payload)), []);
  const setError = useCallback((payload) => dispatch(actions.setField("error", payload)), []);
  const setNow = useCallback((payload) => dispatch(actions.setField("now", payload)), []);

  function setNearby(value) {
    dispatch(actions.setField("nearby", value));
    setPage(1);
    if (!value && sort === "nearest") setSort("ending");
  }
  const requestNumber = useRef(0),
    offset = useRef(0);
  const userId = user?.id;
  useEffect(() => {
    homeApi
      .categories()
      .then(setCategories)
      .catch((e) => setError(e.message));
  }, [setCategories, setError]);
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, setQuery, setPage]);
  const load = useCallback(async () => {
    const version = ++requestNumber.current;
    try {
      let response;
      if (savedOnly) {
        const all = (userId ? await homeApi.watchlist() : []).map((a) => ({
          ...a,
          distance_km:
            nearby && a.latitude != null && a.longitude != null ? distanceKm(nearby, a) : null,
        }));
        const filtered = all.filter(
          (a) =>
            (!category || a.category_id === category) &&
            (!qualityOnly || a.quality_verified === true) &&
            (!query || a.name.toLowerCase().includes(query.toLowerCase())) &&
            (status === "ALL" || phaseOf(a) === status) &&
            (!nearby || (a.distance_km != null && a.distance_km <= nearby.radiusKm)),
        );
        filtered.sort((a, b) =>
          sort === "nearest"
            ? a.distance_km - b.distance_km
            : sort === "bids"
              ? b.bid_count - a.bid_count
              : sort === "price-low"
                ? Number(a.current_price) - Number(b.current_price)
                : sort === "price-high"
                  ? Number(b.current_price) - Number(a.current_price)
                  : sort === "newest"
                    ? Date.parse(b.created_at) - Date.parse(a.created_at)
                    : Date.parse(a.end_time) - Date.parse(b.end_time),
        );
        response = {
          items: filtered.slice((page - 1) * 12, page * 12),
          pagination: {
            page,
            total: filtered.length,
            totalPages: Math.ceil(filtered.length / 12),
          },
          serverTime: new Date().toISOString(),
        };
      } else {
        const params = new URLSearchParams({
          page: String(page),
          limit: "12",
          sort,
          status,
          search: query,
          ...(qualityOnly ? { qualityOnly: "true" } : {}),
          ...(category ? { category } : {}),
          ...(nearby
            ? {
                latitude: String(nearby.latitude),
                longitude: String(nearby.longitude),
                radiusKm: String(nearby.radiusKm),
              }
            : {}),
        });
        response = await homeApi.auctions(params);
      }
      if (version !== requestNumber.current) return;
      offset.current = Date.parse(response.serverTime) - Date.now();
      setNow(Date.now() + offset.current);
      setData(response);
      setError("");
    } catch (e) {
      if (version === requestNumber.current) setError(e.message);
    } finally {
      if (version === requestNumber.current) setLoading(false);
    }
  }, [
    category,
    nearby,
    status,
    sort,
    query,
    page,
    savedOnly,
    qualityOnly,
    userId,
    setData,
    setLoading,
    setError,
    setNow,
  ]);
  useEffect(() => {
    queueMicrotask(load);
    const poll = setInterval(load, 10000),
      clock = setInterval(() => setNow(Date.now() + offset.current), 1000);
    function invalidate() {
      requestNumber.current++;
    }
    window.addEventListener("auction:watchlist-changed", load);
    return () => {
      invalidate();
      clearInterval(poll);
      clearInterval(clock);
      window.removeEventListener("auction:watchlist-changed", load);
    };
  }, [load, setNow]);
  const roomIds = data?.items.map((a) => a.id).join(",") || "";
  useEffect(() => {
    if (!roomIds) return;
    const socket = io(API_URL);
    let timer;
    socket.on("connect", () => roomIds.split(",").forEach((id) => socket.emit("auction:join", id)));
    socket.on("auction:updated", () => {
      clearTimeout(timer);
      timer = setTimeout(load, 80);
    });
    return () => {
      clearTimeout(timer);
      socket.disconnect();
    };
  }, [roomIds, load]);
  function filter(setter, value) {
    setter(value);
    setPage(1);
  }

  return {
    nearby,
    setNearby,
    qualityOnly,
    setQualityOnly,
    hasFilters: Boolean(
      search || category || nearby || qualityOnly || status !== "ALL" || sort !== "ending",
    ),
    // Xóa cả query đã gửi và ô đang nhập để lần debounce cũ không giữ kết quả rỗng.
    filterRevision: state.filterRevision,
    resetFilters: () => {
      dispatch(actions.setField("filterRevision", (value) => value + 1));
      setSearch("");
      setQuery("");
      setCategory("");
      setStatus("ALL");
      setQualityOnly(false);
      setSort("ending");
      setNearby(null);
      setPage(1);
    },
    categories,
    category,
    setCategory,
    status,
    setStatus,
    sort,
    setSort,
    search,
    setSearch,
    page,
    setPage,
    data,
    loading,
    error,
    now,
    load,
    filter,
  };
}
