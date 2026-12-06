/** Chỉ đọc thông tin khi mở link; hai bước xác nhận email và trả tiền đều cần người dùng bấm. */
import { useReducer, useRef, useEffect, useState } from "react";
import { actions, reducer } from "../duck.js";
import { paymentApi } from "../api.js";
import { paymentLink } from "../link.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
export function usePaymentConfirmation(user, raw) {
  const [link] = useState(() => paymentLink(raw, window.location.origin));
  const userId = user?.id;
  const [state, dispatch] = useReducer(reducer, {
    info: null,
    busy: false,
    error: "",
    done: false,
  });
  const set = (field, value) => dispatch(actions.setField(field, value));
  const lock = useRef(false),
    alive = useRef(true),
    notify = useNotify();
  useEffect(() => {
    alive.current = true;
    const controller = new AbortController();
    if (userId && link) {
      set("busy", true);
      paymentApi
        .details(link.orderId, link.token, controller.signal)
        .then((info) => {
          if (alive.current) set("info", info);
        })
        .catch((e) => {
          if (alive.current && !controller.signal.aborted) set("error", e.message);
        })
        .finally(() => {
          if (alive.current) set("busy", false);
        });
    }
    return () => {
      alive.current = false;
      controller.abort();
    };
  }, [userId, link]);
  async function perform(pay) {
    if (lock.current || !link || !state.info) return;
    lock.current = true;
    set("busy", true);
    set("error", "");
    try {
      if (pay) {
        await paymentApi.pay(link.orderId, link.token);
        if (!alive.current) return;
        set("done", true);
        window.history.replaceState(window.history.state, "", window.location.pathname);
        window.dispatchEvent(new Event("auction:notifications-changed"));
        notify({ type: "success", message: "Đơn hàng đã được thanh toán thành công." });
      } else {
        await paymentApi.confirm(link.orderId, { token: link.token, oobCode: link.oobCode });
        if (alive.current) set("info", { ...state.info, emailVerified: true });
      }
    } catch (e) {
      if (alive.current) {
        set("error", e.message);
        notify({ type: "error", message: e.message });
      }
    } finally {
      lock.current = false;
      if (alive.current) set("busy", false);
    }
  }
  return { ...state, link, verify: () => perform(false), pay: () => perform(true) };
}
