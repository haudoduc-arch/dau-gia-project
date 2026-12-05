/** Tick xanh chỉ biểu thị phiên đã được quản trị viên duyệt đăng bán. */
import { Symbol } from "./Symbol.jsx";
export function ApprovalMark({ status }) {
  if (status !== "APPROVED") return null;
  return (
    <span
      className="approval-mark"
      title="Quản trị viên đã duyệt đăng bán; không phải chứng nhận chất lượng."
      aria-label="Đã duyệt đăng bán"
    >
      <Symbol name="check" size={14} />
      <span>Đã duyệt</span>
    </span>
  );
}
