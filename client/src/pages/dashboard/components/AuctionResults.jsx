/**
 * Hiển thị bộ lọc, bảng và tổng hợp kết quả đấu giá; nhận dữ liệu và callback từ module sở hữu.
 */
import { Link } from "react-router-dom";
import { money, dateTime } from "../../../shared/lib/format.js";
import { Badge, Empty, ErrorState, Loading, Pagination } from "../../../components/ui/index.js";
import { useAuctionResults } from "../hooks/useAuctionResults.js";

export default function AuctionResults() {
  const {
    data,
    error,
    categories,
    page,
    setPage,
    busy,
    draft,
    setDraft,
    setFilters,
    load,
    download,
    change,
  } = useAuctionResults();
  return (
    <section className="found-panel">
      <div className="found-section-heading">
        <div>
          <h2>Kết quả đấu giá & dòng tiền</h2>
          <p className="found-muted">
            Lọc theo ngày kết thúc phiên, giờ Việt Nam. Giá chốt khác doanh số đã thanh toán.
          </p>
        </div>
        <button className="found-button secondary" disabled={!data || busy} onClick={download}>
          {busy ? "Đang xuất…" : "Xuất CSV"}
        </button>
      </div>
      <form
        className="found-report-filters found-form"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setFilters(draft);
        }}
      >
        <div className="found-form-grid">
          <label>
            Từ ngày kết thúc
            <input
              type="date"
              value={draft.from}
              onChange={(e) => change("from", e.target.value)}
            />
          </label>
          <label>
            Đến ngày kết thúc
            <input
              type="date"
              value={draft.to}
              min={draft.from || undefined}
              onChange={(e) => change("to", e.target.value)}
            />
          </label>
          <label>
            Danh mục báo cáo
            <select value={draft.categoryId} onChange={(e) => change("categoryId", e.target.value)}>
              <option value="">Tất cả danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Trạng thái báo cáo
            <select value={draft.status} onChange={(e) => change("status", e.target.value)}>
              {[
                ["ALL", "Tất cả"],
                ["ACTIVE", "Đang diễn ra"],
                ["SCHEDULED", "Sắp bắt đầu"],
                ["ENDED", "Đã kết thúc"],
                ["PENDING", "Chờ duyệt"],
                ["REJECTED", "Bị từ chối"],
                ["CANCELLED", "Đã hủy"],
              ].map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Tìm theo sản phẩm hoặc người bán
          <input
            value={draft.search}
            maxLength={200}
            onChange={(e) => change("search", e.target.value)}
          />
        </label>
        <div className="found-actions">
          <button
            className="found-button secondary"
            type="button"
            onClick={() => {
              const empty = {
                from: "",
                to: "",
                categoryId: "",
                status: "ALL",
                search: "",
              };
              setDraft(empty);
              setFilters(empty);
              setPage(1);
            }}
          >
            Xóa bộ lọc
          </button>
          <button className="found-button">Lọc kết quả</button>
        </div>
      </form>
      {error && <ErrorState message={error} onRetry={load} />}
      {!data ? (
        <Loading />
      ) : (
        <>
          <div className="found-stat-grid">
            {[
              ["Phiên kết thúc", data.summary.ended],
              ["Có người thắng", data.summary.sold],
              ["Không có người thắng", data.summary.no_winner],
              ["Đơn chờ trả", data.summary.unpaid_orders],
              ["Đơn đã trả", data.summary.paid_orders],
              ["Đơn quá hạn", data.summary.expired_orders],
            ].map(([label, value]) => (
              <div className="found-stat-card" key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className="found-money-summary">
            <div>
              <span>Phí sàn đã thu</span>
              <strong>{money(data.summary.platform_fees)}</strong>
            </div>
            <div>
              <span>Đã giải ngân cho người bán</span>
              <strong>{money(data.summary.seller_received)}</strong>
            </div>
            <div>
              <span>Tổng giá chốt</span>
              <strong>{money(data.summary.hammer_total)}</strong>
            </div>
            <div>
              <span>Đã thanh toán</span>
              <strong>{money(data.summary.paid_total)}</strong>
            </div>
            <div>
              <span>Cọc đang giữ</span>
              <strong>{money(data.summary.held)}</strong>
            </div>
            <div>
              <span>Cọc đã hoàn</span>
              <strong>{money(data.summary.refunded)}</strong>
            </div>
            <div>
              <span>Cọc đã khấu trừ</span>
              <strong>{money(data.summary.applied)}</strong>
            </div>
            <div>
              <span>Cọc quá hạn</span>
              <strong>{money(data.summary.forfeited)}</strong>
            </div>
          </div>
          {data.items.length ? (
            <>
              <div className="found-table-wrap">
                <table className="found-table">
                  <thead>
                    <tr>
                      <th>Phiên / người bán</th>
                      <th>Kết thúc</th>
                      <th>Trạng thái</th>
                      <th>Người thắng</th>
                      <th>Giá cuối</th>
                      <th>Lượt / người</th>
                      <th>Đơn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <Link to={`/product/${a.id}`}>{a.name}</Link>
                          <small className="found-block">{a.seller}</small>
                        </td>
                        <td>{dateTime(a.end_time)}</td>
                        <td>
                          <Badge status={a.phase} />
                        </td>
                        <td>{a.winner || "—"}</td>
                        <td>{money(a.current_price)}</td>
                        <td>
                          {a.bid_count} / {a.participant_count}
                        </td>
                        <td>{a.order_status ? <Badge status={a.order_status} /> : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
            </>
          ) : (
            <Empty title="Không có kết quả phù hợp" />
          )}
        </>
      )}
    </section>
  );
}
