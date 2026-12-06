/**
 * Quản lý form đăng nhập/đăng ký và ngăn gửi lặp khi đang xử lý.
 */
import { authenticate } from "../api.js";
import { useRef, useReducer, useCallback, useEffect } from "react";
import { saveSession } from "../../../shared/auth/session.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
import { actions, reducer } from "../duck.js";

export function useAuthDialog({ mode, onSuccess }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    fullName: "",
    email: "",
    password: "",
    busy: false,
    error: "",
    retryUntil: 0,
    remaining: 0,
  }));
  const { fullName, email, password, busy, error, retryUntil, remaining } = state;
  useEffect(() => {
    if (!retryUntil) return;
    const update = () =>
      dispatch(
        actions.setField("remaining", Math.max(0, Math.ceil((retryUntil - Date.now()) / 1000))),
      );
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [retryUntil]);
  const setFullName = useCallback((payload) => dispatch(actions.setField("fullName", payload)), []);
  const setEmail = useCallback((payload) => dispatch(actions.setField("email", payload)), []);
  const setPassword = useCallback((payload) => dispatch(actions.setField("password", payload)), []);
  const setBusy = useCallback((payload) => dispatch(actions.setField("busy", payload)), []);
  const setError = useCallback((payload) => dispatch(actions.setField("error", payload)), []);
  const signup = mode === "signup",
    notify = useNotify(),
    lock = useRef(false);

  /**
   * Kiểm dữ liệu form và gửi thao tác người dùng đã xác nhận.
   */
  async function submit(event) {
    event.preventDefault();
    if (lock.current || retryUntil > Date.now()) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const session = await authenticate(signup, {
        email,
        password,
        ...(signup ? { fullName } : {}),
      });
      saveSession(session);
      onSuccess(session.user);
      notify({
        type: "success",
        title: signup ? "Tạo tài khoản thành công" : "Chào mừng bạn trở lại",
        message: signup
          ? "Bạn có thể khám phá và đăng sản phẩm. Vào Tài khoản để xác thực email; admin duyệt quyền tham gia đấu giá riêng."
          : `Xin chào ${session.user.fullName}.`,
      });
    } catch (e) {
      if (e.status === 429)
        dispatch(actions.setField("retryUntil", Date.now() + e.retryAfterSeconds * 1000));
      setError(e.message);
      notify({
        type: "error",
        title: signup ? "Chưa thể tạo tài khoản" : "Đăng nhập chưa thành công",
        message: e.message,
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return {
    remaining,
    signup,
    fullName,
    setFullName,
    email,
    setEmail,
    password,
    setPassword,
    busy,
    error,
    submit,
  };
}
