/**
 * Đọc/ghi PostgreSQL cho duyệt phiên, xác minh tài khoản và xem thống kê; giữ kiểm tra phụ thuộc
 * dữ liệu ở tầng DB.
 */
import { pool, one, transaction, notify } from "../config/database.js";
import { fail } from "../utils/domain-error.js";
import { selectAuction } from "./catalog.repository.js";

export const findModerationAuctions = () =>
  pool.query(`${selectAuction} ORDER BY a.created_at DESC LIMIT 100`).then((r) => r.rows);
export const findAdminUsers = () =>
  pool
    .query(
      "SELECT id,email,full_name,verified,email_verified_at,email_verification_required,status,role FROM users ORDER BY created_at DESC LIMIT 100",
    )
    .then((r) => r.rows);
export const verifyUser = (userId, verified) =>
  transaction(async (db) => {
    const current = await one(
      db,
      "SELECT email_verification_required,email_verified_at FROM users WHERE id=$1 FOR UPDATE",
      [userId],
    );
    if (!current) fail(404, "Không tìm thấy tài khoản.");
    if (verified && current.email_verification_required && !current.email_verified_at)
      fail(409, "Người dùng cần xác thực email trước khi quản trị viên duyệt tài khoản.");
    const user = await one(
      db,
      "UPDATE users SET verified=$2,updated_at=now() WHERE id=$1 RETURNING id,email,full_name,verified",
      [userId, verified],
    );
    if (!user) fail(404, "Không tìm thấy tài khoản.");
    await notify(
      db,
      user.id,
      "VERIFICATION",
      verified ? "Tài khoản đã được xác minh" : "Trạng thái xác minh thay đổi",
      verified
        ? "Bạn có thể đặt cọc và tham gia đấu giá."
        : "Vui lòng liên hệ quản trị viên để xác minh lại.",
    );
    return user;
  });
/**
 * Lưu quyết định duyệt và thông báo cho người bán trong cùng giao dịch.
 */
export const moderateWithNotification = (auctionId, reviewerId, input) =>
  transaction(async (db) => {
    const a = await one(db, "SELECT * FROM auctions WHERE id=$1 FOR UPDATE", [auctionId]);
    if (!a) fail(404, "Không tìm thấy phiên.");
    if (a.approval_status !== "PENDING") fail(409, "Phiên đã được duyệt.");
    if (new Date(a.end_time) <= new Date()) fail(409, "Phiên đã quá thời gian kết thúc.");
    await db.query(
      "INSERT INTO auction_moderation_reviews(id,auction_id,reviewer_id,status,reason,reviewed_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,now())",
      [auctionId, reviewerId, input.status, input.reason],
    );
    const product = await one(db, "SELECT seller_id,name FROM products WHERE id=$1", [
      a.product_id,
    ]);
    await notify(
      db,
      product.seller_id,
      "MODERATION",
      input.status === "APPROVED" ? "Phiên đấu giá được duyệt" : "Phiên đấu giá bị từ chối",
      `${product.name}: ${input.reason}`,
      { auctionId },
    );
    return one(
      db,
      "UPDATE auctions SET approval_status=$2,updated_at=now() WHERE id=$1 RETURNING *",
      [auctionId, input.status],
    );
  });
export async function findAdminStatistics() {
  const stats = await one(
    pool,
    `SELECT (SELECT count(*)::int FROM users) AS users,(SELECT count(*)::int FROM auctions) AS auctions,(SELECT count(*)::int FROM bids) AS bids,(SELECT coalesce(sum(total_amount),0) FROM orders WHERE status='PAID') AS sales,(SELECT count(*)::int FROM auctions WHERE approval_status='PENDING') AS pending,(SELECT count(*)::int FROM auctions WHERE approval_status='APPROVED' AND start_time<=now() AND end_time>now() AND status<>'CANCELLED') AS live`,
  );
  stats.platform_fees = (
    await one(pool, "SELECT coalesce(sum(amount),0) AS total FROM platform_fees")
  ).total;
  stats.daily = (
    await pool.query(`SELECT to_char(calendar.day,'DD/MM') AS day,coalesce(sum(o.total_amount),0) AS amount
    FROM generate_series(date_trunc('day',now() AT TIME ZONE 'Asia/Ho_Chi_Minh')-interval '6 days',date_trunc('day',now() AT TIME ZONE 'Asia/Ho_Chi_Minh'),interval '1 day') AS calendar(day)
    LEFT JOIN orders o ON o.updated_at>=(calendar.day AT TIME ZONE 'Asia/Ho_Chi_Minh') AND o.updated_at<((calendar.day+interval '1 day') AT TIME ZONE 'Asia/Ho_Chi_Minh') AND o.status='PAID'
    GROUP BY calendar.day ORDER BY calendar.day`)
  ).rows;
  return stats;
}
