/**
 * Đọc thông báo riêng, nhận tín hiệu socket và đánh dấu đã đọc.
 */
import { notificationApi } from "../api.js";
import { useCallback, useEffect, useRef, useReducer } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { API_URL } from "../../../shared/api/client.js";
import { getSession } from "../../../shared/auth/session.js";
import { useNotify } from "../notification-context.js";
import { actions, reducer } from "../duck.js";

export function useNotificationCenter() {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    open: false,
    data: null,
    page: 1,
    error: "",
    busy: false,
  }));
  const { open, data, page, error, busy } = state;
  const setOpen = useCallback((payload) => dispatch(actions.setField("open", payload)), []);
  const setData = useCallback((payload) => dispatch(actions.setField("data", payload)), []);
  const setPage = useCallback((payload) => dispatch(actions.setField("page", payload)), []);
  const setError = useCallback((payload) => dispatch(actions.setField("error", payload)), []);
  const setBusy = useCallback((payload) => dispatch(actions.setField("busy", payload)), []);

  const notify = useNotify(),
    navigate = useNavigate(),
    button = useRef(null),
    panel = useRef(null),
    seen = useRef(new Set()),
    initialized = useRef(false);
  const refresh = useCallback(
    async (announce = false) => {
      try {
        const incoming = await notificationApi.list(page);
        if (announce && initialized.current) {
          const event = incoming.items.find(
            (item) =>
              !seen.current.has(item.id) &&
              ["OUTBID", "WON", "REFUND", "ORDER_EXPIRED", "MODERATION", "VERIFICATION"].includes(
                item.type,
              ),
          );
          if (event)
            notify({
              type: event.type === "OUTBID" || event.type === "ORDER_EXPIRED" ? "info" : "success",
              title: event.title,
              message: event.content,
            });
        }
        incoming.items.forEach((item) => seen.current.add(item.id));
        initialized.current = true;
        setData(incoming);
        setError("");
      } catch (e) {
        setError(e.message);
      }
    },
    [page, notify, setData, setError],
  );
  useEffect(() => {
    let active = true;
    async function update() {
      if (active) await refresh();
    }
    const socket = io(API_URL, { auth: { token: getSession()?.token } });
    const changed = () => {
      refresh(true);
      window.dispatchEvent(new Event("auction:notifications-changed"));
    };
    socket.on("connect", update);
    socket.on("notifications:changed", changed);
    update();
    const timer = setInterval(update, 15000);
    return () => {
      active = false;
      clearInterval(timer);
      socket.disconnect();
    };
  }, [refresh]);
  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!panel.current?.contains(event.target) && !button.current?.contains(event.target))
        setOpen(false);
    }
    function escape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open, setOpen]);
  /**
   * Đánh dấu thông báo đã đọc rồi mở màn hình có liên quan khi người dùng chọn thông báo.
   */
  async function read(item) {
    if (busy) return;
    setBusy(true);
    try {
      await notificationApi.read(item);
      await refresh();
      if (item) {
        setOpen(false);
        navigate(
          item.type === "ORDER_DELIVERY"
            ? "/profile?tab=orders"
            : item.data?.auctionId
              ? `/product/${item.data.auctionId}`
              : `/profile?tab=${item.type === "VERIFICATION" ? "account" : "wallet"}`,
        );
      }
    } catch (e) {
      notify({ type: "error", message: e.message });
    } finally {
      setBusy(false);
    }
  }

  return {
    open,
    setOpen,
    data,
    page,
    setPage,
    error,
    busy,
    button,
    panel,
    refresh,
    read,
  };
}
