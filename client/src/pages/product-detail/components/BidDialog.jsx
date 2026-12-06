/**
 * Hiển thị xác nhận số tiền trước khi gửi bid; nhận dữ liệu và callback từ module sở hữu.
 */
import { money } from "../../../shared/lib/format.js";
import { Modal, MoneyInput } from "../../../components/ui/index.js";

export default function BidDialog({
  changeBidAmount,
  a,
  setDialog,
  busy,
  amount,
  retryPending,
  inlineError,
  isOpen,
  minimum,
  step,
  submitBid,
}) {
  return (
    <Modal title="Xác nhận lượt trả giá" busy={busy} onClose={() => setDialog(null)}>
      <p className="found-muted">{a.name}</p>
      <form onSubmit={submitBid} className="found-form">
        <dl className="found-specs">
          <div>
            <dt>Giá hiện tại</dt>
            <dd>{money(a.current_price)}</dd>
          </div>
          <div>
            <dt>Giá tối thiểu</dt>
            <dd data-testid="minimum-bid">{money(minimum)}</dd>
          </div>
          <div>
            <dt>Bước giá</dt>
            <dd>{money(step)}</dd>
          </div>
        </dl>
        <label>
          Giá bạn muốn trả (VND)
          <MoneyInput
            aria-label="Giá bạn muốn trả (VND)"
            autoFocus
            min={retryPending ? a.starting_price : minimum}
            step={step}
            max="999999999999999"
            required
            value={amount}
            onValueChange={changeBidAmount}
          />
        </label>
        <button type="button" className="found-link" onClick={() => changeBidAmount(minimum)}>
          Dùng mức tối thiểu {money(minimum)}
        </button>
        {inlineError && (
          <p role="alert" className="found-field-error">
            {inlineError}
          </p>
        )}
        {retryPending && (
          <p className="found-notice">
            Chưa nhận được xác nhận từ máy chủ. Kiểm tra lại cùng lượt gửi sẽ không tạo bid trùng,
            kể cả khi giá hiện tại đã thay đổi.
          </p>
        )}
        {!isOpen && !retryPending && (
          <p className="found-field-error">Phiên đã đóng, không nhận thêm lượt trả giá.</p>
        )}
        <p className="found-footnote">
          Giá có thể thay đổi trong lúc bạn xác nhận. Hệ thống chỉ ghi nhận khi giá còn hợp lệ;
          không tự động tăng giá thay bạn.
        </p>
        <div className="found-actions">
          <button
            type="button"
            className="found-button secondary"
            disabled={busy}
            onClick={() => setDialog(null)}
          >
            Hủy
          </button>
          <button className="found-button" disabled={busy || (!isOpen && !retryPending)}>
            {busy
              ? "Đang gửi lượt trả giá…"
              : retryPending
                ? "Kiểm tra lại lượt đã gửi"
                : "Xác nhận trả giá"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
