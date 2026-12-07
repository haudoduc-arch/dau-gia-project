/**
 * Đọc/ghi PostgreSQL cho báo cáo kết quả phiên, tổng tiền và xuất CSV; giữ kiểm tra phụ thuộc dữ
 * liệu ở tầng DB.
 */
import { transaction } from "../config/database.js";

/**
 * Tính tổng hợp và danh sách kết quả từ cùng snapshot, lọc ngày kết thúc theo giờ Việt Nam.
 */
export async function auctionReport(input, { exportAll = false } = {}) {
  return transaction(async (db) => {
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const cte = `WITH report AS (
      SELECT a.id,p.name,p.category_id,c.name AS category,p.seller_id,s.full_name AS seller,
        a.start_time,a.end_time,a.current_price,a.starting_price,a.approval_status,a.status,
        CASE WHEN a.approval_status='PENDING' THEN 'PENDING' WHEN a.approval_status='REJECTED' THEN 'REJECTED'
          WHEN a.status='CANCELLED' THEN 'CANCELLED' WHEN a.end_time<=now() THEN 'ENDED'
          WHEN a.start_time>now() THEN 'SCHEDULED' ELSE 'ACTIVE' END AS phase,
        w.full_name AS winner,o.id AS order_id,o.status AS order_status,o.total_amount,o.payment_deadline,o.funds_status,o.seller_net_amount,coalesce(f.amount,0) AS collected_fee,
        (SELECT count(*)::int FROM bids WHERE auction_id=a.id) AS bid_count,
        (SELECT count(*)::int FROM deposits WHERE auction_id=a.id) AS participant_count,
        (SELECT coalesce(sum(amount),0) FROM deposits WHERE auction_id=a.id AND status='HELD') AS held,
        (SELECT coalesce(sum(amount),0) FROM deposits WHERE auction_id=a.id AND status='REFUNDED') AS refunded,
        (SELECT coalesce(sum(amount),0) FROM deposits WHERE auction_id=a.id AND status='APPLIED') AS applied,
        (SELECT coalesce(sum(amount),0) FROM deposits WHERE auction_id=a.id AND status='FORFEITED') AS forfeited
      FROM auctions a JOIN products p ON p.id=a.product_id JOIN categories c ON c.id=p.category_id
      JOIN users s ON s.id=p.seller_id LEFT JOIN users w ON w.id=a.winner_id LEFT JOIN orders o ON o.auction_id=a.id LEFT JOIN platform_fees f ON f.order_id=o.id
      WHERE ($1::date IS NULL OR a.end_time>=($1::date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
        AND ($2::date IS NULL OR a.end_time<(($2::date+1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'))
        AND ($3::uuid IS NULL OR p.category_id=$3)
        AND (p.name ILIKE $4 OR s.full_name ILIKE $4)
    ), filtered AS(SELECT * FROM report WHERE $5='ALL' OR phase=$5)`;
    const args = [
      input.from || null,
      input.to || null,
      input.categoryId || null,
      `%${input.search}%`,
      input.status,
    ];
    const summary = (
      await db.query(
        `${cte} SELECT count(*)::int AS total,
      count(*) FILTER(WHERE phase='ENDED')::int AS ended,
      count(*) FILTER(WHERE phase='ENDED' AND winner IS NOT NULL)::int AS sold,
      count(*) FILTER(WHERE phase='ENDED' AND winner IS NULL)::int AS no_winner,
      count(*) FILTER(WHERE order_status='PAID')::int AS paid_orders,
      count(*) FILTER(WHERE order_status='PENDING_PAYMENT')::int AS unpaid_orders,
      count(*) FILTER(WHERE order_status='EXPIRED')::int AS expired_orders,
      coalesce(sum(current_price) FILTER(WHERE phase='ENDED' AND winner IS NOT NULL),0) AS hammer_total,
      coalesce(sum(total_amount) FILTER(WHERE order_status='PAID'),0) AS paid_total,
      coalesce(sum(collected_fee),0) AS platform_fees,
      coalesce(sum(seller_net_amount) FILTER(WHERE funds_status='RELEASED'),0) AS seller_received,
      coalesce(sum(held),0) AS held,coalesce(sum(refunded),0) AS refunded,
      coalesce(sum(applied),0) AS applied,coalesce(sum(forfeited),0) AS forfeited FROM filtered`,
        args,
      )
    ).rows[0];
    const limit = exportAll ? 5000 : input.limit,
      offset = exportAll ? 0 : (input.page - 1) * limit;
    const items = (
      await db.query(`${cte} SELECT * FROM filtered ORDER BY end_time DESC,id LIMIT $6 OFFSET $7`, [
        ...args,
        limit,
        offset,
      ])
    ).rows;
    return {
      summary,
      items,
      pagination: {
        page: exportAll ? 1 : input.page,
        limit,
        total: summary.total,
        totalPages: Math.ceil(summary.total / limit),
      },
      truncated: exportAll && summary.total > limit,
    };
  });
}
