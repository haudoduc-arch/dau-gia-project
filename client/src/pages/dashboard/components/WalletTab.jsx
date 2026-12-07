/**
 * Hiển thị phần ví và cọc trong dashboard.
 */
import { Link } from "react-router-dom";
import { money, dateTime, statusLabels } from "../../../shared/lib/format.js";
import { Badge, Empty } from "../../../components/ui/index.js";
import OnlineTopups from "./OnlineTopups.jsx";

export default function WalletTab({ data, refresh, open }) {
  return (
    <div className="wallet-page">
      <div className="found-wallet-card">
        <div>
          <span>VÍ CỦA BẠN</span>
          <small className="wallet-balance-label">Số dư khả dụng</small>
          <strong>{money(data.wallet.balance)}</strong>
          <p>Đang giữ cọc {money(data.wallet.locked)}</p>
        </div>
        <button
          className="found-button light"
          disabled={!data.methods?.demo.enabled}
          onClick={() => open("topup")}
        >
          Nạp tiền demo
        </button>
      </div>
      <p className="found-footnote">
        Ví demo phục vụ đồ án, không liên kết tài khoản ngân hàng. Tiền cọc được giữ riêng và khấu
        trừ khi thanh toán đơn thắng.
      </p>
      <div className="found-panel wallet-funds-summary">
        <p>
          <strong>Tiền mua hàng đang được hệ thống giữ: {money(data.wallet.purchase_held)}</strong>
          <br />
          Đã trừ ví; sẽ chuyển cho người bán khi bạn xác nhận đã nhận hàng.
        </p>
        <p>
          <strong>Tiền bán hàng chờ giải ngân: {money(data.wallet.sales_pending)}</strong>
          <br />
          Tiền thực nhận sau phí sàn, chưa thuộc số dư khả dụng; được cộng khi người mua xác nhận
          nhận hàng.
        </p>
      </div>
      <p className="found-footnote">
        Phí sàn dự kiến trên các đơn bán đang giữ tiền: {money(data.wallet.sales_pending_fees)}. Chỉ
        thu khi giải ngân.
      </p>
      <OnlineTopups methods={data.methods} onWalletChanged={refresh} />
      <div className="found-panel">
        <h2>Các khoản đặt cọc</h2>
        {data.deposits.length ? (
          <div className="found-table-wrap">
            <table className="found-table">
              <thead>
                <tr>
                  <th>Phiên</th>
                  <th className="wallet-money-cell">Số tiền</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {data.deposits.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <Link to={`/product/${d.auction_id}`}>{d.name}</Link>
                    </td>
                    <td className="wallet-money-cell">{money(d.amount)}</td>
                    <td>
                      <Badge status={d.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Chưa có khoản đặt cọc" />
        )}
      </div>
      <div className="found-panel">
        <h2>Lịch sử giao dịch</h2>
        {data.wallet.transactions.length ? (
          <div className="found-table-wrap">
            <table className="found-table">
              <thead>
                <tr>
                  <th>Giao dịch</th>
                  <th className="wallet-money-cell">Số tiền</th>
                  <th>Thời gian</th>
                </tr>
              </thead>
              <tbody>
                {data.wallet.transactions.map((t) => (
                  <tr key={t.id}>
                    <td>
                      {t.provider === "VNPAY_SANDBOX"
                        ? "Nạp ví qua VNPAY Sandbox"
                        : statusLabels[t.kind] || t.kind}
                    </td>
                    <td className="wallet-money-cell">
                      <strong>{money(t.amount)}</strong>
                    </td>
                    <td>{dateTime(t.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Ví của bạn chưa có giao dịch" />
        )}
      </div>
    </div>
  );
}
