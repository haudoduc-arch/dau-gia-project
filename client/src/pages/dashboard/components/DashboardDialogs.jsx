/**
 * Hiển thị các cửa sổ xác nhận thao tác ở hồ sơ; nhận dữ liệu và callback từ module sở hữu.
 */
import { money } from "../../../shared/lib/format.js";
import { Modal, MoneyInput } from "../../../components/ui/index.js";
import ReviewModal from "./ReviewModal.jsx";

export default function DashboardDialogs({
  dialog,
  busy,
  setDialog,
  topup,
  amount,
  setAmount,
  data,
  act,
  reason,
  setReason,
}) {
  return (
    <>
      {dialog?.type === "topup" && (
        <Modal title="Nạp tiền vào ví demo" busy={busy} onClose={() => setDialog(null)}>
          <form className="found-form wallet-topup-form" onSubmit={topup}>
            <p>Tiền demo chỉ phục vụ thử nghiệm đồ án. Tối đa 100 triệu VND mỗi lần nạp.</p>
            <label>
              Số tiền (VND)
              <MoneyInput
                min="1"
                max="100000000"
                value={amount}
                onValueChange={setAmount}
                disabled={busy}
                aria-label="Số tiền (VND)"
              />
            </label>
            <div className="found-amount-options" aria-label="Số tiền demo gợi ý">
              {["100000", "500000", "1000000", "5000000"].map((v) => (
                <button
                  type="button"
                  key={v}
                  aria-pressed={amount === v}
                  disabled={busy}
                  onClick={() => setAmount(v)}
                >
                  {money(v)}
                </button>
              ))}
            </div>
            <div className="wallet-topup-total">
              <span>Số tiền sẽ nạp</span>
              <strong>{money(amount)}</strong>
            </div>
            <button className="found-button" disabled={busy || !amount}>
              {busy ? "Đang nạp…" : "Xác nhận nạp demo"}
            </button>
          </form>
        </Modal>
      )}
      {dialog?.type === "pay" && (
        <Modal title="Thanh toán đơn đấu giá" busy={busy} onClose={() => setDialog(null)}>
          <h3>{dialog.item.name}</h3>
          <dl className="found-specs">
            <div>
              <dt>Giá thắng</dt>
              <dd>{money(dialog.item.total_amount)}</dd>
            </div>
            <div>
              <dt>Cọc đã giữ</dt>
              <dd>{money(dialog.item.deposit_amount)}</dd>
            </div>
            <div>
              <dt>Còn thanh toán</dt>
              <dd>
                <strong>
                  {money(
                    Number(dialog.item.total_amount) - Number(dialog.item.deposit_amount || 0),
                  )}
                </strong>
              </dd>
            </div>
            <div>
              <dt>Số dư khả dụng</dt>
              <dd>{money(data.wallet.balance)}</dd>
            </div>
          </dl>
          <p>
            Hệ thống khấu trừ tiền cọc và số tiền còn lại, sau đó chuyển giá bán vào ví người bán.
          </p>
          <div className="found-actions">
            <button
              className="found-button secondary"
              disabled={busy}
              onClick={() => setDialog(null)}
            >
              Để sau
            </button>
            <button
              className="found-button"
              disabled={busy}
              onClick={() =>
                act(`orders/${dialog.item.id}/pay`, {}, "Đơn hàng đã được thanh toán thành công.")
              }
            >
              {busy ? "Đang thanh toán…" : "Xác nhận thanh toán"}
            </button>
          </div>
        </Modal>
      )}
      {dialog?.type === "cancel" && (
        <Modal title="Hủy phiên đấu giá" busy={busy} onClose={() => setDialog(null)}>
          <form
            className="found-form"
            onSubmit={(e) => {
              e.preventDefault();
              act(
                `auctions/${dialog.item.id}/cancel`,
                { reason },
                "Đã hủy phiên và hoàn các khoản cọc đang giữ.",
              );
            }}
          >
            <p>{dialog.item.name}</p>
            <label>
              Lý do hủy
              <textarea
                required
                minLength={5}
                maxLength={2000}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <p className="found-footnote">
              Không thể hủy nếu đã có người trả giá trước khi máy chủ nhận yêu cầu này.
            </p>
            <button className="found-button danger" disabled={busy}>
              {busy ? "Đang hủy…" : "Xác nhận hủy phiên"}
            </button>
          </form>
        </Modal>
      )}
      {dialog?.type === "review" && (
        <ReviewModal
          item={dialog.item}
          busy={busy}
          onClose={() => setDialog(null)}
          onSubmit={(status, reason) =>
            act(
              `admin/auctions/${dialog.item.id}/review`,
              { status, reason },
              status === "APPROVED"
                ? "Đã duyệt sản phẩm và phiên đấu giá."
                : "Đã từ chối phiên và thông báo cho người bán.",
            )
          }
        />
      )}
      {dialog?.type === "verify" && (
        <Modal
          title={dialog.item.verified ? "Thu hồi xác minh" : "Xác minh tài khoản"}
          busy={busy}
          onClose={() => setDialog(null)}
        >
          <p>
            <strong>{dialog.item.full_name}</strong>
            <br />
            {dialog.item.email}
          </p>
          <p>
            {dialog.item.verified
              ? "Tài khoản sẽ không thể đặt cọc hoặc trả giá mới cho tới khi được xác minh lại."
              : "Chỉ xác nhận sau khi đã kiểm tra thông tin người tham gia theo quy trình đồ án."}
          </p>
          <button
            className="found-button"
            disabled={busy}
            onClick={() =>
              act(
                `admin/users/${dialog.item.id}/verify`,
                { verified: !dialog.item.verified },
                "Đã cập nhật trạng thái xác minh tài khoản.",
              )
            }
          >
            {busy ? "Đang cập nhật…" : "Xác nhận"}
          </button>
        </Modal>
      )}
    </>
  );
}
