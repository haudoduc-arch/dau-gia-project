/** Thông báo dùng chung cho các thao tác bắt buộc xác thực email, đưa người dùng về đúng bước. */
import { Link } from "react-router-dom";
export default function EmailVerificationRequired({ action = "tiếp tục" }) {
  return (
    <div className="found-notice" role="status">
      <div>
        <strong>Cần xác thực email</strong>
        <p>Vui lòng xác thực email trước khi {action}.</p>
        <Link className="found-button secondary" to="/profile?tab=account">
          Xác thực email ngay
        </Link>
      </div>
    </div>
  );
}
