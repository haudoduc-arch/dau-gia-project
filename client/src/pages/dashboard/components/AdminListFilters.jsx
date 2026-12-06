/** Bộ lọc dùng chung giữa hai danh sách của trang quản trị, không phải component toàn ứng dụng. */
export default function AdminListFilters({ kind, list }) {
  const users = kind === "users";
  return (
    <form className="found-form admin-list-filters" onSubmit={list.apply}>
      <label>
        {users ? "Tìm tài khoản" : "Tìm phiên/người bán"}
        <input
          type="search"
          maxLength={200}
          value={list.draft.search}
          onChange={(e) => list.change("search", e.target.value)}
        />
      </label>
      <label>
        {users ? "Trạng thái xác minh" : "Trạng thái xét duyệt"}
        <select value={list.draft.filter} onChange={(e) => list.change("filter", e.target.value)}>
          {(users
            ? [
                ["ALL", "Tất cả"],
                ["VERIFIED", "Đã xác minh"],
                ["UNVERIFIED", "Chưa xác minh"],
              ]
            : [
                ["ALL", "Tất cả"],
                ["PENDING", "Chờ duyệt"],
                ["APPROVED", "Đã duyệt"],
                ["REJECTED", "Từ chối"],
              ]
          ).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {!users && (
        <label>
          Thời hạn phiên
          <select value={list.draft.time} onChange={(e) => list.change("time", e.target.value)}>
            <option value="ALL">Tất cả thời hạn</option>
            <option value="ELIGIBLE">Còn thời hạn</option>
            <option value="EXPIRED">Đã quá hạn</option>
          </select>
        </label>
      )}
      <div className="found-actions">
        <button type="button" className="found-button secondary" onClick={list.clear}>
          Xóa lọc
        </button>
        <button className="found-button" disabled={list.loading}>
          Lọc danh sách
        </button>
      </div>
    </form>
  );
}
