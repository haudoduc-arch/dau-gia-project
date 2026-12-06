/** Gửi link và đồng bộ kết quả đã được BE kiểm; khóa thao tác, cooldown và thông báo dùng cùng UI hiện có. */
import { useEffect, useReducer, useRef } from "react";
import { api } from "../../../shared/api/client.js";
import { getSession } from "../../../shared/auth/session.js";
import { useNotify } from "../../../features/notifications/notification-context.js";
import { actions, reducer } from "../email-verification.duck.js";

function readableError(error) {
  const messages = {
    "auth/operation-not-allowed": "Chưa bật Email/Password trong Firebase Authentication.",
    "auth/unauthorized-continue-uri":
      "Địa chỉ website chưa được thêm vào Authorized domains của Firebase.",
    "auth/invalid-continue-uri": "Địa chỉ quay lại từ email chưa hợp lệ.",
    "auth/invalid-api-key": "Cấu hình xác thực email chưa hợp lệ.",
    "auth/invalid-credential":
      "Chưa đăng nhập được dịch vụ email. Mật khẩu tài khoản xác thực có thể khác mật khẩu website; vui lòng liên hệ quản trị viên.",
    "auth/wrong-password": "Mật khẩu tài khoản xác thực chưa khớp. Vui lòng liên hệ quản trị viên.",
    "auth/user-not-found": "Chưa có liên kết email. Hãy bấm Gửi email xác thực trước.",
    "auth/too-many-requests": "Dịch vụ email đang giới hạn yêu cầu. Vui lòng thử lại sau.",
    "auth/network-request-failed":
      "Chưa kết nối được dịch vụ email. Vui lòng kiểm tra mạng và thử lại.",
    "auth/user-disabled": "Tài khoản xác thực email đang bị khóa.",
    "auth/weak-password": "Mật khẩu chưa đáp ứng chính sách của dịch vụ xác thực email.",
  };
  return (
    messages[error.code] ||
    (error.code?.startsWith("auth/")
      ? "Chưa thực hiện được xác thực email. Vui lòng thử lại."
      : error.message)
  );
}

export function useEmailVerification(user, onProfileSaved) {
  const [state, dispatch] = useReducer(reducer, {
    password: "",
    config: null,
    error: "",
    busy: false,
    retryUntil: 0,
    remaining: 0,
    sent: false,
  });
  const lock = useRef(false),
    alive = useRef(true),
    notify = useNotify();
  const set = (field, value) => dispatch(actions.setField(field, value));
  useEffect(() => {
    set("password", "");
  }, [user.id]);
  useEffect(() => {
    alive.current = true;
    api("auth/email/config")
      .then((config) => {
        if (alive.current) set("config", config);
      })
      .catch((error) => {
        if (alive.current) set("error", error.message);
      });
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
  /** Dùng token BE ban đầu để không ghi đè UI nếu người dùng đổi tài khoản giữa lúc đang gửi. */
  async function perform(send) {
    if (lock.current || !state.config?.enabled) return;
    if (send && state.retryUntil > Date.now()) return;
    lock.current = true;
    set("busy", true);
    set("error", "");
    const sessionToken = getSession()?.token;
    try {
      if (send) {
        const prepared = await api("auth/email/prepare", { currentPassword: state.password });
        set("retryUntil", Date.now() + prepared.retryAfterSeconds * 1000);
      }
      const sdk = await import("../../../shared/firebase/email-verification.js");
      const idToken = await sdk.verificationToken({
        email: user.email,
        password: state.password,
        projectId: state.config.projectId,
        create: send,
      });
      const updated = await api("auth/email/sync", {
        idToken,
        ...(state.password ? { currentPassword: state.password } : {}),
      });
      if (getSession()?.token !== sessionToken || !alive.current) return;
      onProfileSaved(updated);
      if (updated.emailVerified) {
        set("password", "");
        await sdk.clearVerificationSession();
        if (!alive.current || getSession()?.token !== sessionToken) return;
        notify({ type: "success", message: "Email đã được xác thực thành công." });
      } else if (send) {
        await sdk.sendVerificationEmail({
          email: user.email,
          password: state.password,
          projectId: state.config.projectId,
        });
        if (!alive.current || getSession()?.token !== sessionToken) return;
        set("sent", true);
        set("password", "");
        notify({
          type: "success",
          message: "Đã gửi link xác thực. Hãy mở hộp thư, bấm link rồi quay lại kiểm tra.",
        });
      } else {
        set(
          "error",
          "Email chưa được xác thực. Hãy bấm link trong thư rồi kiểm tra lại; nhớ xem cả thư rác.",
        );
      }
    } catch (error) {
      if (import.meta.env.DEV)
        console.warn("[EmailVerification]", error.code || error.status || "unknown");
      if (alive.current && getSession()?.token === sessionToken) {
        const message = readableError(error);
        set("error", message);
        if (error.status === 429)
          set("retryUntil", Date.now() + Math.max(60, error.retryAfterSeconds || 60) * 1000);
        notify({ type: "error", message });
      }
    } finally {
      lock.current = false;
      if (alive.current) set("busy", false);
    }
  }
  return {
    ...state,
    setPassword: (value) => set("password", value),
    send: () => perform(true),
    check: () => perform(false),
  };
}
