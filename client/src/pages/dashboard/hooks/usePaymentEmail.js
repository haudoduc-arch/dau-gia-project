/** Gửi link theo từng đơn, giữ cooldown và trạng thái trong duck của trang hồ sơ. */
import { useEffect, useReducer, useRef } from "react";
import { actions, reducer } from "../duck.js";
import { dashboardApi } from "../api.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
export function usePaymentEmail(orderId) {
  const [state, dispatch] = useReducer(reducer, {
    busy: false,
    error: "",
    sent: false,
    retryUntil: 0,
    remaining: 0,
  });
  const set = (field, value) => dispatch(actions.setField(field, value));
  const lock = useRef(false),
    alive = useRef(true),
    notify = useNotify();
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!state.retryUntil) return;
    const tick = () =>
      set("remaining", Math.max(0, Math.ceil((state.retryUntil - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [state.retryUntil]);
  async function send() {
    if (lock.current || state.retryUntil > Date.now()) return;
    lock.current = true;
    set("busy", true);
    set("error", "");
    try {
      const result = await dashboardApi.request(
        "orders/" + orderId + "/payment-email",
        {},
        { signal: AbortSignal.timeout(20000) },
      );
      if (!alive.current) return;
      set("sent", true);
      set("retryUntil", Date.now() + result.retryAfterSeconds * 1000);
      notify({
        type: "success",
        message:
          "Đã yêu cầu gửi email. Mở link trong thư để xác nhận đúng đơn này; chưa có tiền bị trừ.",
      });
    } catch (e) {
      if (alive.current) {
        set("error", e.message);
        if (e.status === 429)
          set("retryUntil", Date.now() + Math.max(60, e.retryAfterSeconds || 60) * 1000);
        notify({ type: "error", message: e.message });
      }
    } finally {
      lock.current = false;
      if (alive.current) set("busy", false);
    }
  }
  return { ...state, send };
}
