/**
 * Hiển thị hộp thoại đăng nhập/đăng ký; nhận dữ liệu và callback từ module sở hữu.
 */
import PasswordField from "./PasswordField.jsx";
import { Link } from "react-router-dom";
import { Modal } from "../../../components/ui/index.js";
import { useAuthDialog } from "../hooks/useAuthDialog.js";

export default function AuthDialog({ mode, onClose, onModeChange, onSuccess }) {
  const {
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
      title={signup ? "Tìm thấy điều mới." : "Chào mừng trở lại."}
      busy={busy}
      onClose={onClose}
    >
      <Link className="wordmark found-auth-wordmark" to="/" onClick={onClose}>
        found<span className="wordmark-period">.</span>
      </Link>
      <p className="found-muted">Một nơi cho những món đồ đáng được tiếp nối.</p>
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
      <p className="found-footnote">
        Thông tin và phiên đấu giá được lưu trên hệ thống. Ví demo phục vụ đồ án, không dùng tiền
        thật.
      </p>
    </Modal>
  );
}
