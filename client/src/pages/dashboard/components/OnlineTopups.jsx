/**
 * Hiển thị form và lịch sử nạp VNPAY Sandbox; nhận dữ liệu và callback từ module sở hữu.
 */
import { money, dateTime } from "../../../shared/lib/format.js";
import {
  Badge,
  Empty,
  ErrorState,
  Modal,
  Symbol,
  MoneyInput,
} from "../../../components/ui/index.js";
import { useOnlineTopups } from "../hooks/useOnlineTopups.js";

export default function OnlineTopups({ methods, onWalletChanged }) {
  const {
    params,
    items,
    selected,
    creating,
    setCreating,
    amount,
    setAmount,
    busy,
    error,
    refresh,
    show,
    close,
    create,
  } = useOnlineTopups({ methods, onWalletChanged });
  return (
    <section className="found-panel wallet-online-panel">
      <div className="found-section-heading wallet-payment-heading">
        <div>
          <h2>Nạp qua cổng thanh toán</h2>
          <p className="found-muted">VNPAY Sandbox · giao dịch thử nghiệm, không dùng tiền thật</p>
        </div>
        <button
          className="found-button"
          disabled={!methods?.vnpay.enabled}
          onClick={() => setCreating(true)}
        >
          Nạp qua VNPAY
        </button>
      </div>
      {!methods?.vnpay.enabled && (
        <div className="found-notice">
          <Symbol name="info" />
          <p>
            VNPAY Sandbox chưa được bật trên hệ thống. Bạn vẫn có thể dùng nút nạp demo để thử đặt
            cọc và thanh toán.
          </p>
        </div>
      )}
      {params.get("payment") === "invalid-signature" && (
        <ErrorState message="Không xác thực được kết quả chuyển hướng. Ví chỉ cập nhật khi nhận thông báo hợp lệ từ cổng thanh toán." />
      )}
      {error && <ErrorState message={error} onRetry={refresh} />}
      {items.length ? (
        <div className="found-table-wrap">
          <table className="found-table">
            <thead>
              <tr>
                <th>Yêu cầu</th>
                <th className="wallet-money-cell">Số tiền</th>
                <th>Trạng thái</th>
                <th>Tạo lúc</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((value) => (
                <tr key={value.id}>
                  <td>
                    {value.id.slice(0, 8).toUpperCase()}
                    <small className="found-block">VNPAY Sandbox</small>
                  </td>
                  <td className="wallet-money-cell">{money(value.amount)}</td>
                  <td>
                    <Badge status={value.status}>{topupLabel(value.status)}</Badge>
                  </td>
                  <td>{dateTime(value.created_at)}</td>
                  <td>
                    <button className="found-link" onClick={() => show(value)}>
                      Chi tiết
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Chưa có yêu cầu nạp online">
          Mọi yêu cầu và trạng thái xác minh sẽ được lưu tại đây.
        </Empty>
      )}
      {creating && (
        <Modal title="Nạp qua VNPAY Sandbox" busy={busy} onClose={() => setCreating(false)}>
          <form className="found-form wallet-topup-form" onSubmit={create}>
            <p>
              Thử thanh toán bằng thông tin thử nghiệm trên cổng VNPAY. Số tiền từ 5.000 đến
              100.000.000 VND.
            </p>
            <label>
              Số tiền nạp online (VND)
              <MoneyInput
                min={methods?.vnpay.minimum || "5000"}
                max={methods?.vnpay.maximum || "100000000"}
                disabled={busy}
                value={amount}
                onValueChange={setAmount}
                aria-label="Số tiền nạp online (VND)"
              />
            </label>
            <div className="found-amount-options" aria-label="Số tiền online gợi ý">
              {["100000", "500000", "1000000", "2000000"].map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={amount === value}
                  disabled={busy}
                  onClick={() => setAmount(value)}
                >
                  {money(value)}
                </button>
              ))}
            </div>
            <div className="wallet-topup-total">
              <span>Số tiền yêu cầu nạp</span>
              <strong>{money(amount)}</strong>
            </div>
            <button className="found-button" disabled={busy || !amount}>
              {busy ? "Đang tạo yêu cầu…" : "Tạo yêu cầu thanh toán"}
            </button>
          </form>
        </Modal>
      )}
      {selected && (
        <Modal title="Chi tiết nạp tiền" onClose={close}>
          <Badge status={selected.status}>{topupLabel(selected.status)}</Badge>
          <dl className="found-specs">
            <div>
              <dt>Số tiền</dt>
              <dd>{money(selected.amount)}</dd>
            </div>
            <div>
              <dt>Mã yêu cầu</dt>
              <dd>{selected.id.slice(0, 8).toUpperCase()}</dd>
            </div>
            <div>
              <dt>Cổng thanh toán</dt>
              <dd>VNPAY Sandbox</dd>
            </div>
            <div>
              <dt>Hạn thanh toán</dt>
              <dd>{dateTime(selected.expires_at)}</dd>
            </div>
            <div>
              <dt>Mã giao dịch VNPAY</dt>
              <dd>{selected.provider_transaction_id || "Chưa xác nhận"}</dd>
            </div>
            {selected.paid_at && (
              <div>
                <dt>Cộng ví lúc</dt>
                <dd>{dateTime(selected.paid_at)}</dd>
              </div>
            )}
          </dl>
          {selected.status === "PENDING" ? (
            <>
              <div className="found-notice">
                <Symbol name="clock" />
                <p>
                  Đang chờ cổng thanh toán xác nhận. Việc quay về trang này không tự cộng tiền vào
                  ví.
                </p>
              </div>
              {params.get("response") === "24" && (
                <p className="found-field-error">
                  Cổng thanh toán báo bạn đã hủy thao tác. Yêu cầu này vẫn chờ thông báo từ cổng
                  hoặc tự hết hạn.
                </p>
              )}
              <a className="found-button" href={selected.checkout_url}>
                Mở VNPAY Sandbox
              </a>
            </>
          ) : selected.status === "SUCCESS" ? (
            <div className="found-inline-success">
              <Symbol name="check" />
              Máy chủ đã xác minh và cộng tiền vào ví.
            </div>
          ) : (
            <p className="found-muted">
              {selected.status === "EXPIRED"
                ? "Yêu cầu đã hết hạn trên hệ thống. Nếu đã thanh toán, thông báo hợp lệ đến trễ vẫn được xử lý; không tạo thêm yêu cầu khi chưa rõ kết quả."
                : "Yêu cầu chưa thành công và chưa được cộng vào ví."}
            </p>
          )}
          <button className="found-link" onClick={refresh}>
            Cập nhật trạng thái
          </button>
        </Modal>
      )}
    </section>
  );
}
const topupLabel = (status) =>
  ({
    PENDING: "Chờ xác nhận",
    SUCCESS: "Đã cộng ví",
    FAILED: "Không thành công",
    CANCELLED: "Đã hủy",
    EXPIRED: "Hết hạn",
  })[status] || status;
