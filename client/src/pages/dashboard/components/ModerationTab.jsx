/**
 * Hiển thị phần duyệt và xác minh trong dashboard.
 */
import AdminAuctionList from "./AdminAuctionList.jsx";
import AdminUserList from "./AdminUserList.jsx";
import { money } from "../../../shared/lib/format.js";

export default function ModerationTab({ user, data, open }) {
  return (
    <>
      <div className="found-stat-grid">
        {[
          ["Tài khoản", data.stats?.users],
          ["Phiên đang diễn ra", data.stats?.live],
          ["Chờ duyệt", data.stats?.pending],
          ["Tổng lượt trả giá", data.stats?.bids],
        ].map(([label, value]) => (
          <div className="found-stat-card" key={label}>
            <span>{label}</span>
            <strong>{value || 0}</strong>
          </div>
        ))}
      </div>
      <div className="found-panel">
        <div className="found-section-heading">
          <h2>Doanh số đã thanh toán</h2>
          <strong>{money(data.stats?.sales)}</strong>
        </div>
        <div className="found-sales-chart" role="img" aria-label="Doanh số 7 ngày gần nhất">
          {data.stats?.daily.map((d) => (
            <div key={d.day}>
              <span>{money(d.amount)}</span>
              <div
                style={{
                  height: `${Math.max(3, (Number(d.amount) / Math.max(1, ...data.stats.daily.map((v) => Number(v.amount)))) * 100)}px`,
                }}
              />
              <small>{d.day}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="found-panel">
        <div className="found-section-heading">
          <h2>Phí sàn đã thu</h2>
          <strong>{money(data.stats?.platform_fees)}</strong>
        </div>
        <p className="found-muted">
          Chỉ tính phí đã ghi nhận khi giải ngân, không tính tiền đơn đang giữ.
        </p>
      </div>
      <AdminAuctionList open={open} />
      <AdminUserList user={user} open={open} />
    </>
  );
}
