/**
 * Hiển thị hộp thoại đăng nhập/đăng ký; nhận dữ liệu và callback từ module sở hữu.
 */
import PasswordField from "./PasswordField.jsx";
import { Link } from "react-router-dom";
import { Modal } from "../../../components/ui/index.js";
import { useAuthDialog } from "../hooks/useAuthDialog.js";

export default function AuthDialog({ mode, onClose, onModeChange, onSuccess }) {
  const {
    restart,
    pending,
    sent,
    verifyEmail,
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
  } = useAuthDialog({ mode, onClose, onModeChange, onSuccess });
  return (
    <Modal
      title={
        pending
          ? "Xác thực email trước khi đăng nhập"
          : signup
            ? "Tìm thấy điều mới."
            : "Chào mừng trở lại."
      }
      busy={busy}
      onClose={onClose}
    >
      <Link className="wordmark found-auth-wordmark" to="/" onClick={onClose}>
        found<span className="wordmark-period">.</span>
      </Link>
      <p className="found-muted">Một nơi cho những món đồ đáng được tiếp nối.</p>
      {!pending && (
        <div className="auth-tabs" role="tablist" aria-label="Đăng nhập hoặc đăng ký">
          <button
            className={`auth-tab ${!signup ? "auth-tab-active" : ""}`}
            type="button"
            role="tab"
            aria-selected={!signup}
            disabled={busy}
            onClick={() => onModeChange("login")}
          >
            Đăng nhập
          </button>
          <button
            className={`auth-tab ${signup ? "auth-tab-active" : ""}`}
            type="button"
            role="tab"
            aria-selected={signup}
            disabled={busy}
            onClick={() => onModeChange("signup")}
          >
            Tạo tài khoản
          </button>
        </div>
      )}
      {pending ? (
        <div className="found-form">
          <p className="found-notice" role="status">
            {pending.user.emailVerified
              ? "Email đã xác thực. Bạn có thể đăng nhập; bước tiếp theo là admin duyệt tài khoản."
              : "Tài khoản đã được tạo nhưng chưa đăng nhập. Hãy xác thực email: " +
                pending.user.email}
          </p>
          {error && (
            <p className="found-field-error" role="alert">
              {error}
            </p>
          )}
          {pending.user.emailVerified ? (
            <button className="found-button" disabled={busy} onClick={submit}>
              Tiếp tục đăng nhập
            </button>
          ) : (
            <>
              <button
                type="button"
                className="found-button"
                disabled={busy || remaining > 0}
                onClick={() => verifyEmail(true)}
              >
                {remaining > 0
                  ? "Gửi lại sau " + remaining + " giây"
                  : sent
                    ? "Gửi lại email xác thực"
                    : "Gửi email xác thực"}
              </button>
              <button
                type="button"
                className="found-button secondary"
                disabled={busy}
                onClick={() => verifyEmail(false)}
              >
                Tôi đã bấm link, kiểm tra lại
              </button>
            </>
          )}
          <p className="found-muted">
            Nếu tải lại hoặc đóng trang, nhập email/mật khẩu tại Đăng nhập để tiếp tục. Chưa xác
            thực thì chưa được cấp phiên đăng nhập.
          </p>
          <Link to="/forgot-password" onClick={onClose}>
            Quên mật khẩu / Khôi phục xác thực email
          </Link>
          <button
            type="button"
            className="found-link"
            disabled={busy}
            onClick={() => {
              restart();
              onModeChange("login");
            }}
          >
            Quay lại đăng nhập
          </button>
        </div>
      ) : (
        <form className="found-form" onSubmit={submit}>
          {signup && (
            <label>
              Họ và tên
              <input
                autoComplete="name"
                required
                minLength={2}
                maxLength={150}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              maxLength={320}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <PasswordField
            signup={signup}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={busy}
          />
          {!signup && <Link to="/forgot-password">Quên mật khẩu?</Link>}
          {error && (
            <p className="found-field-error" role="alert">
              {error}
            </p>
          )}
          {remaining > 0 && (
            <p className="found-notice" role="status">
              Vui lòng chờ {remaining} giây trước khi thử lại.
            </p>
          )}
          <button className="found-button" disabled={busy || remaining > 0}>
            {busy ? "Đang xử lý…" : signup ? "Tạo tài khoản" : "Đăng nhập"}
          </button>
        </form>
      )}
      <p className="found-footnote">
        Thông tin và phiên đấu giá được lưu trên hệ thống. Ví demo phục vụ đồ án, không dùng tiền
        thật.
      </p>
    </Modal>
  );
}
