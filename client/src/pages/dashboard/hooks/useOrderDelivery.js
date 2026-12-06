/** Đọc/lưu giao nhận từ API, chống gửi lặp và tải lịch sử sau khi máy chủ xác nhận. */
import { useCallback, useEffect, useReducer, useRef } from "react";
import { dashboardApi } from "../api.js";
import { actions, reducer } from "../duck.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
export function useOrderDelivery(id, onChanged) {
  const [state, dispatch] = useReducer(reducer, {
    data: null,
    error: "",
    busy: false,
    form: { recipientName: "", recipientPhone: "", address: "", carrier: "", trackingCode: "" },
  });
  const set = useCallback((key, value) => dispatch(actions.setField(key, value)), []),
    lock = useRef(false),
    notify = useNotify();
  const load = useCallback(
    async (signal) => {
      try {
        const data = await dashboardApi.delivery(id, signal);
        if (signal?.aborted) return;
        set("data", data);
        set("error", "");
        set("form", {
          recipientName: data.recipient_name || "",
          recipientPhone: data.recipient_phone || "",
          address: data.delivery_address || "",
          carrier: data.carrier || "",
          trackingCode: data.tracking_code || "",
        });
      } catch (e) {
        if (!signal?.aborted) set("error", e.message);
      }
    },
    [id, set],
  );
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);
  async function submit(action, event) {
    event?.preventDefault();
    if (lock.current) return;
    lock.current = true;
    set("busy", true);
    try {
      await dashboardApi.updateDelivery(id, { action, ...state.form });
      await load();
      onChanged();
      notify({ type: "success", message: "Đã cập nhật giao nhận đơn hàng." });
    } catch (e) {
      set("error", e.message);
      notify({ type: "error", message: e.message });
    } finally {
      lock.current = false;
      set("busy", false);
    }
  }
  return {
    ...state,
    load: () => load(),
    change: (key, value) => set("form", (f) => ({ ...f, [key]: value })),
    submit,
  };
}
