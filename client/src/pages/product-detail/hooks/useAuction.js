/**
 * Kết hợp Socket.IO với đọc snapshot có thứ tự; tự đồng bộ khi mất mạng/kết nối lại.
 */
import { mergeBidUpdate } from "../realtime.js";
import { productApi } from "../api.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { API_URL } from "../../../shared/api/client.js";
import { getSession } from "../../../shared/auth/session.js";

export function useAuction(id, userId) {
  const [auction, setAuction] = useState(null),
    [error, setError] = useState(""),
    [connection, setConnection] = useState("connecting"),
    [now, setNow] = useState(() => Date.now());
  const offset = useRef(0),
    refreshRef = useRef(async () => {});
  const refresh = useCallback(() => refreshRef.current(), []);
  useEffect(() => {
    const state = {
      active: true,
      inFlight: null,
      queued: false,
      timer: null,
      latest: null,
      lastSync: 0,
    };
    /**
     * Đọc dữ liệu cần thiết cho màn hình, cập nhật trạng thái thành công hoặc thông báo lỗi.
     */
    async function load() {
      if (state.inFlight) {
        state.queued = true;
        await state.inFlight;
        return state.latest;
      }
      state.inFlight = (async () => {
        let reads = 0;
        do {
          reads++;
          state.queued = false;
          try {
            const snapshot = await productApi.detail(id);
            if (!state.active) return;
            // Một HTTP GET khởi chạy trước bid có thể về sau socket; không cho giá lùi lại.
            if (state.latest && snapshot.bid_count < state.latest.bid_count) {
              state.queued = true;
              continue;
            }
            state.lastSync = Date.now();
            state.latest = snapshot;
            offset.current = Date.parse(snapshot.serverTime) - Date.now();
            setNow(Date.now() + offset.current);
            setAuction(snapshot);
            setError("");
          } catch (e) {
            if (state.active) setError(e.message);
          }
        } while (state.queued && state.active && reads < 2);
      })();
      try {
        await state.inFlight;
        return state.latest;
      } finally {
        state.inFlight = null;
      }
    }
    /** Socket cập nhật giá/lịch sử trực tiếp; API chỉ dùng khi thiếu dữ liệu hoặc đổi trạng thái khác. */
    function receive(event) {
      if (!state.active || event?.auctionId !== id) return;
      const result = mergeBidUpdate(state.latest, event);
      if (result.refresh) return schedule();
      if (result.snapshot === state.latest) return;
      state.latest = result.snapshot;
      setAuction(state.latest);
      setError("");
    }
    refreshRef.current = load;
    function schedule() {
      clearTimeout(state.timer);
      state.timer = setTimeout(load, 60);
    }
    const socket = io(API_URL, {
      auth: { token: getSession()?.token },
      reconnection: true,
      autoConnect: navigator.onLine,
    });
    socket.on("connect", () => {
      if (state.active) setConnection("live");
      socket.emit("auction:join", id);
      load();
    });
    socket.on("disconnect", () => state.active && setConnection("offline"));
    socket.on("connect_error", () => state.active && setConnection("offline"));
    socket.on("auction:updated", receive);
    load();
    const poll = setInterval(() => {
        if (!socket.connected || Date.now() - state.lastSync >= 30000) load();
      }, 5000),
      clock = setInterval(() => state.active && setNow(Date.now() + offset.current), 250);
    function visibility() {
      if (document.visibilityState === "visible") load();
    }
    function offline() {
      socket.disconnect();
      setConnection("offline");
    }
    function online() {
      socket.connect();
      load();
    }
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      state.active = false;
      clearTimeout(state.timer);
      clearInterval(poll);
      clearInterval(clock);
      socket.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      refreshRef.current = async () => {};
    };
  }, [id, userId]);
  return { auction, error, connection, now, refresh };
}
