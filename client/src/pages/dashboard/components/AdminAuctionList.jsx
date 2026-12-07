/** Các phiên quản trị được tìm/lọc/phân trang trên BE, hiển thị rõ phiên quá hạn không còn duyệt được. */
import { Link } from "react-router-dom";
import { Badge, Empty, ErrorState, Loading, Pagination } from "../../../components/ui/index.js";
import { money, dateTime } from "../../../shared/lib/format.js";
import { useAdminList } from "../hooks/useAdminList.js";
import AdminListFilters from "./AdminListFilters.jsx";
export default function AdminAuctionList({ open }) {
  const list = useAdminList("auctions");
  return (
    <div className="found-panel">
      <h2>Duyệt sản phẩm & phiên</h2>
      <AdminListFilters kind="auctions" list={list} />
      {list.error && <ErrorState message={list.error} onRetry={list.refresh} />}
      {!list.data ? (
        list.loading && <Loading />
      ) : (
        <>
          <p className="found-muted">{list.data.pagination.total} phiên phù hợp</p>
          {list.data.items.length ? (
            list.data.items.map((a) => {
              const expired = a.is_expired;
              return (
                <div key={a.id} className="found-moderation-row">
                  <div>
                    <Link to={"/product/" + a.id}>
                      <h3>{a.name}</h3>
                    </Link>
                    <p>
                      {a.seller} · {money(a.starting_price)} · Cọc {money(a.deposit_amount)}
                    </p>
                    <Badge status={a.approval_status} />
                    {a.quality_requested && (
                      <p className="quality-admin-status">
                        {a.quality_verified
                          ? "Chất lượng đã xác minh — có tick xanh"
                          : a.quality_reviewed_at
                            ? "Đã kiểm tra chất lượng, chưa được xác minh"
                            : "Có yêu cầu xác minh chất lượng"}
                      </p>
                    )}
                    <small className="found-block">
                      Kết thúc {dateTime(a.end_time)}
                      {expired ? " · Đã quá hạn, không thể xét duyệt" : ""}
                    </small>
                  </div>
                  <div className="found-actions">
                    {a.quality_requested && (
                      <button
                        className="found-button secondary"
                        disabled={a.approval_status !== "APPROVED" || a.status === "CANCELLED"}
                        title={
                          a.approval_status !== "APPROVED"
                            ? "Duyệt đăng bán trước, sau đó xác minh chất lượng"
                            : undefined
                        }
                        onClick={() => open("quality", a)}
                      >
                        {a.quality_verified ? "Thu hồi chất lượng" : "Xác minh sản phẩm chất lượng"}
                      </button>
                    )}
                    <Link className="found-button secondary" to={"/product/" + a.id}>
                      Xem chi tiết
                    </Link>
                    {a.approval_status === "PENDING" && (
                      <button
                        className="found-button"
                        disabled={expired || a.status === "CANCELLED"}
                        onClick={() => open("review", a)}
                      >
                        Xét duyệt
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <Empty title="Không có phiên phù hợp" />
          )}
          <Pagination
            page={list.page}
            totalPages={list.data.pagination.totalPages}
            onChange={list.setPage}
          />
        </>
      )}
    </div>
  );
}
