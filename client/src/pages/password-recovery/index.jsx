/** Trang khôi phục mật khẩu và tiếp nhận mã email Firebase; giữ khung giao diện Found hiện có. */
import { Link } from "react-router-dom";
import { usePasswordRecovery } from "./hooks/usePasswordRecovery.js";

export default function PasswordRecovery({ mode }) {
  const s = usePasswordRecovery(mode);
  const forgot = s.action === "forgot",
    verify = s.action === "verify";
  const validLink = s.oobCode.length >= 10 && s.oobCode.length <= 2048;
  return (
    <div className="found-page found-recovery-page">
      <section className="found-panel">
        <div className="eyebrow">TÀI KHOẢN CỦA BẠN</div>
        <h1>
          {forgot ? "Quên mật khẩu" : verify ? "Xác nhận email" : "Đặt mật khẩu mới"}
          <span className="title-period">.</span>
        </h1>
        <p className="found-muted">
          {forgot
            ? "Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu."
            : verify
              ? "Xác nhận liên kết trong thư rồi quay lại tài khoản."
              : "Chọn mật khẩu mới cho tài khoản. Các phiên đăng nhập cũ sẽ được đăng xuất."}
        </p>
        {s.message && (
          <p className="found-notice" role="status">
            {s.message}
          </p>
        )}
        {s.error && (
          <p className="found-field-error" role="alert">
            {s.error}
          </p>
        )}
        {!forgot && !validLink && !s.done ? (
          <p role="alert">Liên kết thiếu mã hoặc không hợp lệ. Hãy mở đúng liên kết trong email.</p>
        ) : (
          (!s.done || forgot) && (
            <form className="found-form" onSubmit={s.submit}>
              {forgot ? (
                <label>
                  Email khôi phục
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={320}
                    value={s.email}
                    onChange={(e) => s.set("email", e.target.value)}
                    disabled={s.busy}
                  />
                </label>
              ) : (
                !verify && (
                  <>
                    <label>
                      Mật khẩu mới
                      <input
                        type={s.visible ? "text" : "password"}
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={128}
                        required
                        value={s.password}
                        onChange={(e) => s.set("password", e.target.value)}
                        disabled={s.busy}
                      />
                    </label>
                    <label>
                      Nhập lại mật khẩu mới
                      <input
                        type={s.visible ? "text" : "password"}
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={128}
                        required
                        value={s.confirmation}
                        onChange={(e) => s.set("confirmation", e.target.value)}
                        disabled={s.busy}
                      />
                    </label>
                    <label className="found-consent">
                      <input
                        type="checkbox"
                        checked={s.visible}
                        onChange={(e) => s.set("visible", e.target.checked)}
                      />
                      Hiện mật khẩu
                    </label>
                  </>
                )
              )}
              <button className="found-button" disabled={s.busy || (forgot && s.remaining > 0)}>
                {s.busy
                  ? "Đang xử lý…"
                  : forgot
                    ? s.remaining > 0
                      ? "Gửi lại sau " + s.remaining + " giây"
                      : "Gửi email đặt lại mật khẩu"
                    : verify
                      ? "Xác nhận email"
                      : "Lưu mật khẩu mới"}
              </button>
            </form>
          )
        )}
        <div className="found-actions">
          <Link className="found-button secondary" to="/login">
            Về đăng nhập
          </Link>
          {!forgot && <Link to="/forgot-password">Yêu cầu email mới</Link>}
          {verify && s.done && <Link to="/profile?tab=account">Về tài khoản</Link>}
        </div>
      </section>
    </div>
  );
}
