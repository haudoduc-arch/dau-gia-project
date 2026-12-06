/** Thông báo dùng chung cho các thao tác bắt buộc xác thực email, đưa người dùng về đúng bước. */
import { Link } from "react-router-dom";
export default function EmailVerificationRequired({ action = "tiếp tục", user }) {
  return (
    <div className="found-notice" role="status">
      <div>
        <strong>
          {user?.emailVerified ? "Đang chờ quản trị viên xác minh" : "Cần xác thực email"}
        </strong>
        <p>
          {user?.emailVerified
            ? "Cần quản trị viên duyệt tài khoản trước khi "
            : "Vui lòng xác thực email trước khi "}
          {action}.
        </p>
        <Link className="found-button secondary" to="/profile?tab=account">
          {user?.emailVerified ? "Xem trạng thái tài khoản" : "Xác thực email ngay"}
        </Link>
      </div>
    </div>
  );
}
