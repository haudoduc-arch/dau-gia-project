/** Gửi yêu cầu chung và đổi mật khẩu bằng mã email; không lưu mật khẩu hoặc mã vào storage. */
import { useReducer, useRef, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../../shared/api/client.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
import { actions, reducer } from "../duck.js";

export function usePasswordRecovery(mode) {
  const [params, setParams] = useSearchParams();
  const [state, dispatch] = useReducer(reducer, {
    action:
      mode === "forgot" ? "forgot" : params.get("mode") === "verifyEmail" ? "verify" : "reset",
    email: "",
    password: "",
    confirmation: "",
    visible: false,
    busy: false,
    error: "",
    done: false,
    message: "",
    retryUntil: 0,
    remaining: 0,
  });
  const set = (field, value) => dispatch(actions.setField(field, value));
  const notify = useNotify(),
    lock = useRef(false),
    alive = useRef(true);
  const oobCode = params.get("oobCode") || "";
  const action = state.action;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!state.retryUntil) return;
    const update = () =>
      set("remaining", Math.max(0, Math.ceil((state.retryUntil - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [state.retryUntil]);
  async function submit(event) {
    event.preventDefault();
    if (lock.current || (action === "forgot" && state.remaining > 0)) return;
    if (action === "reset" && state.password !== state.confirmation) {
      set("error", "Hai mật khẩu chưa khớp nhau.");
      return;
    }
    lock.current = true;
    set("busy", true);
    set("error", "");
    try {
      let result;
      if (action === "forgot") {
        result = await api("auth/password/forgot", { email: state.email });
        set("retryUntil", Date.now() + result.retryAfterSeconds * 1000);
      } else if (action === "verify") {
        const sdk = await import("../../../shared/firebase/email-verification.js");
        await sdk.applyVerificationLink(oobCode);
        result = {
          message:
            "Đã xác nhận link email. Quay lại màn hình xác thực và bấm kiểm tra lại; nếu đã đóng trang, nhập email/mật khẩu tại Đăng nhập để tiếp tục.",
        };
      } else {
        result = await api(
          "auth/password/reset",
          { oobCode, newPassword: state.password },
          { signal: AbortSignal.timeout(45000) },
        );
        window.dispatchEvent(
          new CustomEvent("auction:password-reset", { detail: { userId: result.userId } }),
        );
      }
      if (!alive.current) return;
      set("done", true);
      set("message", result.message);
      set("password", "");
      set("confirmation", "");
      if (action !== "forgot") setParams({}, { replace: true });
      notify({ type: "success", message: result.message });
    } catch (error) {
      if (!alive.current) return;
      const message = error.code?.startsWith("auth/")
        ? "Liên kết không hợp lệ, đã hết hạn hoặc đã sử dụng. Hãy yêu cầu email mới."
        : error.message;
      set("error", message);
      if (error.status === 429) set("retryUntil", Date.now() + error.retryAfterSeconds * 1000);
      notify({ type: "error", message });
    } finally {
      lock.current = false;
      if (alive.current) set("busy", false);
    }
  }
  return { ...state, action, oobCode, set, submit };
}
