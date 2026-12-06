/**
 * Hiển thị phần tài khoản trong dashboard.
 */
import EmailVerification from "./EmailVerification.jsx";
import { Symbol } from "../../../components/ui/index.js";

export default function AccountTab({
  user,
  onProfileSaved,
  busy,
  fullName,
  setFullName,
  saveProfile,
  remindersEnabled,
  setRemindersEnabled,
}) {
  return (
    <div className="found-panel">
      <h2>Thông tin tài khoản</h2>
      <form className="found-form" onSubmit={saveProfile}>
        <label>
          Họ và tên
          <input
            value={fullName}
            required
            minLength={2}
            maxLength={150}
            onChange={(e) => setFullName(e.target.value)}
          />
        </label>
        <label>
          Email
          <input value={user.email} readOnly type="email" />
        </label>
        <label className="found-consent">
          <input
            type="checkbox"
            checked={remindersEnabled}
            onChange={(e) => setRemindersEnabled(e.target.checked)}
            disabled={busy}
          />
          Nhắc lịch phiên đã lưu hoặc đã đặt cọc
        </label>
        <p className="found-muted">
          Nhận thông báo trong web trước giờ mở 10 phút và trước khi kết thúc 5 phút. Nhấn Lưu thông
          tin để áp dụng; không gửi SMS/email.
        </p>
        <div className="found-notice">
          <Symbol name="shield" />
          <div>
            <strong>
              {user.verified ? "Tài khoản đã xác minh" : "Đang chờ xác minh thủ công"}
            </strong>
            <p>
              {user.verified
                ? "Quản trị viên đã duyệt quyền tham gia đấu giá của bạn."
                : "Vui lòng liên hệ quản trị viên để được kiểm tra thông tin. Trạng thái sẽ tự cập nhật khi được duyệt."}
            </p>
          </div>
        </div>
        <button className="found-button" disabled={busy}>
          {busy ? "Đang lưu…" : "Lưu thông tin"}
        </button>
      </form>
      <EmailVerification user={user} onProfileSaved={onProfileSaved} />
    </div>
  );
}
