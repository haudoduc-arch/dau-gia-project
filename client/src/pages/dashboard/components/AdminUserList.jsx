/** Tìm tài khoản theo tên/email và phân trang toàn DB; giữ thao tác xác minh có xác nhận. */
import { Badge, Empty, ErrorState, Loading, Pagination } from "../../../components/ui/index.js";
import { useAdminList } from "../hooks/useAdminList.js";
import AdminListFilters from "./AdminListFilters.jsx";
export default function AdminUserList({ user, open }) {
  const list = useAdminList("users");
  return (
    <div className="found-panel">
      <h2>Xác minh người tham gia</h2>
      <AdminListFilters kind="users" list={list} />
      {list.error && <ErrorState message={list.error} onRetry={list.refresh} />}
      {!list.data ? (
        list.loading && <Loading />
      ) : (
        <>
          <p className="found-muted">{list.data.pagination.total} tài khoản phù hợp</p>
          {list.data.items.length ? (
            <div className="found-table-wrap">
              <table className="found-table">
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Vai trò</th>
                    <th>Email</th>
                    <th>Xác minh</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.full_name}</strong>
                        <small className="found-block">{u.email}</small>
                      </td>
                      <td>{u.role === "ADMIN" ? "Quản trị" : "Người dùng"}</td>
                      <td>
                        {u.email_verified_at
                          ? "Đã xác thực"
                          : u.email_verification_required
                            ? "Chờ xác thực email"
                            : "Tài khoản cũ"}
                      </td>
                      <td>
                        <Badge status={u.verified ? "APPROVED" : "PENDING"}>
                          {u.verified ? "Đã xác minh" : "Chờ xác minh"}
                        </Badge>
                      </td>
                      <td>
                        {u.id !== user.id && (
                          <button
                            className="found-link"
                            disabled={
                              !u.verified && u.email_verification_required && !u.email_verified_at
                            }
                            onClick={() => open("verify", u)}
                          >
                            {u.verified ? "Thu hồi xác minh" : "Xác minh"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Không có tài khoản phù hợp" />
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
