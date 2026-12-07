/** Tick xanh chỉ dành cho chất lượng đã được admin xác minh riêng, không dựa vào duyệt đăng bán. */
import { Symbol } from "./Symbol.jsx";
export function ApprovalMark({ verified }) {
  if (verified !== true) return null;
  return (
    <span
      className="approval-mark"
      role="img"
      title="Sản phẩm chất lượng đã được quản trị viên xác minh."
      aria-label="Sản phẩm chất lượng đã xác minh"
    >
      <Symbol name="check" size={18} />
    </span>
  );
}
