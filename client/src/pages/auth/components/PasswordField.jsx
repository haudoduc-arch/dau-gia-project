/** Ô mật khẩu riêng của đăng nhập/đăng ký, cho phép kiểm tra nội dung mà không đổi giá trị. */
import { useId, useState } from "react";
export default function PasswordField({ signup, value, onChange, disabled }) {
  const [visible, setVisible] = useState(false),
    id = useId();
  return (
    <div className="auth-password-control">
      <label htmlFor={id}>Mật khẩu</label>
      <div className="auth-password-field">
        <input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={signup ? "new-password" : "current-password"}
          required
          minLength={8}
          maxLength={128}
          value={value}
          onChange={onChange}
          disabled={disabled}
        />
        <button
          type="button"
          className="auth-password-toggle"
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          aria-pressed={visible}
          disabled={disabled}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? "Ẩn" : "Hiện"}
        </button>
      </div>
    </div>
  );
}
