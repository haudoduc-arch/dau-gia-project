/**
 * Hiển thị menu các phần hồ sơ và quản trị; nhận dữ liệu và callback từ module sở hữu.
 */
import { useEffect, useRef } from "react";
import { Badge } from "../../../components/ui/index.js";

export default function DashboardSidebar({ user, tabs, tab, setParams, pending, onSignOut }) {
  const navigation = useRef(null);
  useEffect(() => {
    // Chỉ cuộn hàng tab, không kéo trang khi mở link sâu vào ví hoặc trang quản trị trên mobile.
    const nav = navigation.current;
    const active = nav?.querySelector('[aria-current="page"]');
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    const box = nav.getBoundingClientRect(),
      item = active.getBoundingClientRect();
    nav.scrollLeft += item.left - box.left - (nav.clientWidth - item.width) / 2;
  }, [tab]);
  return (
    <aside className="found-dashboard-nav">
      <div className="found-account-chip">
        <div>{user.fullName.slice(0, 1).toUpperCase()}</div>
        <strong>{user.fullName}</strong>
        <small>{user.email}</small>
        <Badge status={user.verified ? "APPROVED" : "PENDING"}>
          {user.role === "ADMIN" ? "Quản trị viên" : user.verified ? "Đã xác minh" : "Chờ xác minh"}
        </Badge>
      </div>
      <nav ref={navigation} aria-label="Quản lý tài khoản">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            className={tab === id ? "is-active" : ""}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setParams({ tab: id })}
          >
            {label}
            {id === "orders" && pending.length > 0 && <span>{pending.length}</span>}
          </button>
        ))}
      </nav>
      <button className="found-signout" onClick={onSignOut}>
        Đăng xuất
      </button>
    </aside>
  );
}
