/** Lưu phiên dùng chung giữa các tab cùng origin; BE luôn xác minh token và quyền thực tế. */
export const sessionKey = "auction-session";
const migratedKey = "auction-session-storage-v2";

function parseSession(raw) {
  try {
    const value = JSON.parse(raw || "null");
    return typeof value?.token === "string" &&
      value.token.length > 0 &&
      typeof value?.user?.id === "string"
      ? value
      : null;
  } catch {
    return null;
  }
}

/** Đọc phiên dùng chung, chuyển dữ liệu cũ một lần và dự phòng theo tab khi storage bị chặn. */
export function getSession() {
  try {
    const current = parseSession(localStorage.getItem(sessionKey));
    if (current) return current;
    // Chuyển phiên bản cũ đúng một lần; dấu mốc ngăn tab cũ khôi phục phiên đã đăng xuất.
    if (localStorage.getItem(migratedKey)) {
      sessionStorage.removeItem(sessionKey);
      return null;
    }
    const legacy = parseSession(sessionStorage.getItem(sessionKey));
    if (legacy) saveSession(legacy);
    return legacy;
  } catch {
    return parseSession(sessionStorage.getItem(sessionKey));
  }
}

/** Ghi hoặc xóa phiên cùng dấu mốc chuyển đổi; sự kiện storage báo thay đổi cho các tab khác. */
export function saveSession(value) {
  const serialized = value ? JSON.stringify(value) : null;
  try {
    localStorage.setItem(migratedKey, "1");
    if (serialized) localStorage.setItem(sessionKey, serialized);
    else localStorage.removeItem(sessionKey);
    sessionStorage.removeItem(sessionKey);
  } catch {
    // Chế độ chặn storage vẫn có thể dùng phiên trong tab hiện tại.
    if (serialized) sessionStorage.setItem(sessionKey, serialized);
    else sessionStorage.removeItem(sessionKey);
  }
}
