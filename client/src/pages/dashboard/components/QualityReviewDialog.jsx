/** Quyết định chất lượng riêng của admin, có ghi chú và không làm đổi kết quả duyệt đăng. */
import { useState } from "react";
import { Modal } from "../../../components/ui/index.js";
export default function QualityReviewDialog({ item, busy, onClose, onSubmit }) {
  const [verified, setVerified] = useState(!item.quality_verified),
    [reason, setReason] = useState("");
  return (
    <Modal title="Xác minh chất lượng sản phẩm" busy={busy} onClose={onClose}>
      <form
        className="found-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({ verified, reason });
        }}
      >
        <h3>{item.name}</h3>
        <p className="found-muted">
          Chỉ xác nhận sau khi đã kiểm tra chất lượng. Thao tác này độc lập với duyệt đăng bán và
          quyết định sản phẩm có tick xanh hay không.
        </p>
        <label>
          Kết quả chất lượng
          <select
            value={verified ? "true" : "false"}
            onChange={(e) => setVerified(e.target.value === "true")}
          >
            <option value="true">Xác minh sản phẩm chất lượng</option>
            <option value="false">Chưa đạt / thu hồi tick chất lượng</option>
          </select>
        </label>
        <label>
          Ghi chú xác minh chất lượng
          <textarea
            required
            minLength={1}
            maxLength={2000}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <button className="found-button" disabled={busy}>
          {busy ? "Đang lưu…" : "Lưu kết quả chất lượng"}
        </button>
      </form>
    </Modal>
  );
}
