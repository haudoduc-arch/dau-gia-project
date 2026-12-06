/** Giới hạn riêng login/register theo IP và email băm; đặt sau JSON parser, trước controller. */
import { createHash } from "node:crypto";

export function authAttemptLimits({ clock = Date.now, windowMs = 15 * 60000 } = {}) {
  const buckets = new Map();
  let swept = 0;
  return (req, res, next) => {
    // Express nhận cả chữ hoa/thường và dấu / cuối; chuẩn hóa để không bỏ qua bộ đếm.
    const path = req.path.replace(/\/+$/, "").toLowerCase();
    if (
      req.method !== "POST" ||
      ![
        "/api/auth/login",
        "/api/auth/register",
        "/api/auth/password/forgot",
        "/api/auth/password/reset",
      ].includes(path)
    )
      return next();
    const now = clock(),
      login = path.endsWith("/login");
    if (now - swept >= 60000) {
      for (const [key, b] of buckets) if (b.until <= now) buckets.delete(key);
      swept = now;
    }
    const resetting = path.endsWith("/password/reset"),
      forgetting = path.endsWith("/password/forgot");
    const email = resetting
      ? String(req.body?.oobCode || "invalid").slice(0, 2048)
      : typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase().slice(0, 320)
        : "invalid";
    const identity = createHash("sha256").update(email).digest("hex");
    const prefix = login ? "login" : forgetting ? "forgot" : resetting ? "reset" : "register";
    const limits =
      forgetting || resetting
        ? [
            [`${prefix}:ip:${req.ip}`, 30],
            [`${prefix}:pair:${req.ip}:${identity}`, 5],
            [`${prefix}:account:${identity}`, 10],
          ]
        : login
          ? [
              [`${prefix}:ip:${req.ip}`, 100],
              [`${prefix}:pair:${req.ip}:${identity}`, 5],
              [`${prefix}:account:${identity}`, 30],
            ]
          : [
              [`${prefix}:ip:${req.ip}`, 10],
              [`${prefix}:account:${identity}`, 3],
            ];
    // Không cấp thêm bucket khi đầy; giữ bucket cũ tới hết cửa sổ thay vì xóa để né giới hạn.
    if (buckets.size >= 20000 && limits.some(([key]) => !buckets.has(key))) {
      res.setHeader("Retry-After", "60");
      return res.status(429).json({
        success: false,
        error: "Hệ thống đang nhận nhiều lượt đăng nhập. Vui lòng thử lại sau 60 giây.",
        retryAfterSeconds: 60,
      });
    }
    const selected = limits.map(([key, max]) => {
      let b = buckets.get(key);
      if (!b || b.until <= now) {
        b = { count: 0, until: now + windowMs };
        buckets.set(key, b);
      }
      return { key, max, b };
    });
    const blocked = selected.filter(({ max, b }) => b.count >= max);
    if (blocked.length || buckets.size > 20000) {
      const retry = Math.max(
        1,
        Math.ceil(
          ((blocked.length ? Math.max(...blocked.map((x) => x.b.until)) : now + 60000) - now) /
            1000,
        ),
      );
      res.setHeader("Retry-After", String(retry));
      return res.status(429).json({
        success: false,
        error: `Bạn đã thử quá nhiều lần. Vui lòng thử lại sau ${retry} giây.`,
        retryAfterSeconds: retry,
      });
    }
    // Đặt trước một lượt để các request song song không cùng vượt giới hạn khi còn đang xử lý.
    for (const { b } of selected) b.count++;
    res.once("finish", () => {
      if (login && res.statusCode < 400) {
        for (const { key, b } of selected)
          if (!key.includes(":ip:")) b.count = Math.max(0, b.count - 1);
      }
    });
    next();
  };
}
