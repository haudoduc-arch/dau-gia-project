/** Đăng ký chỉ nhận vé email; chỉ lưu phiên sau khi BE xác nhận được phép đăng nhập. */
import { authenticate } from "../api.js";
import { api } from "../../../shared/api/client.js";
import { useRef, useReducer, useCallback, useEffect } from "react";
import { saveSession } from "../../../shared/auth/session.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
import { actions, reducer } from "../duck.js";

export function useAuthDialog({ mode, onSuccess }) {
  const [state, dispatch] = useReducer(reducer, {
    fullName: "",
    email: "",
    password: "",
    busy: false,
    error: "",
    retryUntil: 0,
    remaining: 0,
    pending: null,
    sent: false,
  });
  const { fullName, email, password, busy, error, retryUntil, remaining, pending, sent } = state;
  const set = useCallback((field, value) => dispatch(actions.setField(field, value)), []);
  useEffect(() => {
    if (!retryUntil) return;
    const tick = () => set("remaining", Math.max(0, Math.ceil((retryUntil - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [retryUntil, set]);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const signup = mode === "signup",
    notify = useNotify(),
    lock = useRef(false);
  function failure(e, title) {
    if (!alive.current) return;
    const message = e.code?.startsWith("auth/")
      ? e.code === "auth/too-many-requests"
        ? "Dịch vụ email đang giới hạn yêu cầu. Vui lòng thử lại sau."
        : "Chưa hoàn tất xác thực email. Kiểm tra cấu hình hoặc dùng Quên mật khẩu nếu tài khoản xác thực đã tồn tại."
      : e.message;
    if (e.status === 429) set("retryUntil", Date.now() + e.retryAfterSeconds * 1000);
    set("error", message);
    notify({ type: "error", title, message });
  }
  /** Vé này chỉ gọi được API email trước đăng nhập; không đưa vào localStorage/bearer token. */
  async function processEmail(ticket, send) {
    const config = send
      ? await api("auth/email/pending/prepare", {
          verificationToken: ticket.verificationToken,
          currentPassword: password,
        })
      : await api("auth/email/config");
    if (send) set("retryUntil", Date.now() + config.retryAfterSeconds * 1000);
    if (!config.enabled) throw Error("Xác thực email đang tạm tắt. Vui lòng thử lại sau.");
    const sdk = await import("../../../shared/firebase/email-verification.js");
    const idToken = await sdk.verificationToken({
      email: ticket.user.email,
      password,
      projectId: config.projectId,
      create: send,
    });
    const user = await api("auth/email/pending/sync", {
      verificationToken: ticket.verificationToken,
      idToken,
      currentPassword: password,
    });
    if (!alive.current) return;
    set("pending", { ...ticket, user });
    if (user.emailVerified) {
      await sdk.clearVerificationSession();
      notify({
        type: "success",
        message: "Email đã xác thực. Bạn có thể tiếp tục đăng nhập và chờ admin duyệt.",
      });
    } else if (send) {
      await sdk.sendVerificationEmail({
        email: ticket.user.email,
        password,
        projectId: config.projectId,
        returnPath: "/login",
      });
      if (!alive.current) return;
      set("sent", true);
      notify({
        type: "success",
        message: "Đã gửi email. Bấm liên kết trong thư rồi quay lại kiểm tra để đăng nhập.",
      });
    } else
      set("error", "Email chưa được xác thực. Hãy bấm liên kết trong hộp thư rồi kiểm tra lại.");
  }
  async function verifyEmail(send) {
    if (lock.current || !pending || (send && retryUntil > Date.now())) return;
    lock.current = true;
    set("busy", true);
    set("error", "");
    try {
      await processEmail(pending, send);
    } catch (e) {
      failure(e, "Chưa hoàn tất xác thực email");
    } finally {
      lock.current = false;
      if (alive.current) set("busy", false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    if (lock.current || (!pending && retryUntil > Date.now())) return;
    lock.current = true;
    set("busy", true);
    set("error", "");
    let awaitingEmail = false;
    try {
      const result = await authenticate(signup && !pending, {
        email,
        password,
        ...(signup && !pending ? { fullName } : {}),
      });
      if (!alive.current) return;
      if (result.emailVerificationRequired) {
        awaitingEmail = true;
        set("pending", result);
        if (signup && !pending) await processEmail(result, true);
        return;
      }
      if (!result.token) throw Error("Máy chủ chưa cấp phiên đăng nhập. Vui lòng thử lại.");
      saveSession(result);
      onSuccess(result.user);
      notify({
        type: "success",
        title: "Đăng nhập thành công",
        message:
          result.user.verified || result.user.role === "ADMIN"
            ? "Chào mừng bạn trở lại."
            : "Email đã xác thực. Tài khoản đang chờ quản trị viên xác minh trước khi giao dịch.",
      });
    } catch (e) {
      failure(
        e,
        awaitingEmail
          ? "Tài khoản đã tạo, cần hoàn tất email"
          : signup
            ? "Chưa thể tạo tài khoản"
            : "Đăng nhập chưa thành công",
      );
    } finally {
      lock.current = false;
      if (alive.current) set("busy", false);
    }
  }
  return {
    signup,
    fullName,
    email,
    password,
    busy,
    error,
    remaining,
    pending,
    sent,
    submit,
    verifyEmail,
    restart: () => {
      set("pending", null);
      set("password", "");
      set("error", "");
    },
    setFullName: (value) => set("fullName", value),
    setEmail: (value) => set("email", value),
    setPassword: (value) => set("password", value),
  };
}
