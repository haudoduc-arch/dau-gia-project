/** Phần xác thực email riêng của trang Tài khoản; không thay đổi trạng thái admin duyệt người tham gia. */
import { useEmailVerification } from "../hooks/useEmailVerification.js";

export default function EmailVerification({ user, onProfileSaved }) {
  const state = useEmailVerification(user, onProfileSaved);
  return (
    <section className="found-email-verification" aria-labelledby="email-verification-title">
      <h3 id="email-verification-title">Xác thực email</h3>
      {user.emailVerified ? (
        <div className="found-notice">
          <div>
            <strong>Email đã được xác thực</strong>
            <p>{user.email}</p>
          </div>
        </div>
      ) : (
        <>
          <p className="found-muted">
            Xác nhận bạn có thể nhận thư tại {user.email}. Sau khi bấm link trong thư, quay lại đây
            để kiểm tra. Bạn vẫn cần được quản trị viên duyệt để tham gia đấu giá.
          </p>
          {state.config?.enabled && (
            <div className="found-form">
              <label>
                Mật khẩu hiện tại để xác thực email
                <input
                  type="password"
                  autoComplete="current-password"
                  value={state.password}
                  maxLength={128}
                  disabled={state.busy}
                  onChange={(e) => state.setPassword(e.target.value)}
                />
              </label>
              <div className="found-email-actions">
                <button
                  type="button"
                  className="found-button"
                  disabled={state.busy || state.remaining > 0 || state.password.length < 8}
                  onClick={state.send}
                >
                  {state.busy
                    ? "Đang xử lý…"
                    : state.remaining > 0
                      ? "Gửi lại sau " + state.remaining + " giây"
                      : state.sent
                        ? "Gửi lại email xác thực"
                        : "Gửi email xác thực"}
                </button>
                <button
                  type="button"
                  className="found-button secondary"
                  disabled={state.busy}
                  onClick={state.check}
                >
                  Tôi đã bấm link, kiểm tra lại
                </button>
              </div>
              <p className="found-muted">
                Không nhận được thư? Kiểm tra thư rác và đúng địa chỉ email. Nếu vừa tải lại trang,
                nhập mật khẩu để nối lại phiên xác thực.
              </p>
            </div>
          )}
          {state.config && !state.config.enabled && (
            <p className="found-muted">Chức năng xác thực email đang tạm tắt.</p>
          )}
        </>
      )}
      {state.error && (
        <p role="alert" className="found-inline-error">
          {state.error}
        </p>
      )}
    </section>
  );
}
