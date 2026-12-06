/** Nhắc phiên trong web: trước mở 10 phút, trước kết thúc 5 phút; DB chống nhắc trùng qua restart. */
import { transaction } from "../config/database.js";
export async function sendAuctionReminders() {
  return transaction(async (db) => {
    const result = await db.query(`WITH due AS (
      SELECT a.id,p.name,p.seller_id,'AUCTION_START_REMINDER'::text AS kind,a.start_time AS scheduled
      FROM auctions a JOIN products p ON p.id=a.product_id
      WHERE a.approval_status='APPROVED' AND a.status IN ('SCHEDULED','ACTIVE')
        AND a.start_time>now() AND a.start_time<=now()+interval '10 minutes'
      UNION ALL
      SELECT a.id,p.name,p.seller_id,'AUCTION_END_REMINDER',a.end_time
      FROM auctions a JOIN products p ON p.id=a.product_id
      WHERE a.approval_status='APPROVED' AND a.status IN ('SCHEDULED','ACTIVE')
        AND a.start_time<=now() AND a.end_time>now() AND a.end_time<=now()+interval '5 minutes'
    ), interested AS (
      SELECT user_id,auction_id FROM watchlists
      UNION SELECT user_id,auction_id FROM deposits WHERE status='HELD'
    ) INSERT INTO notifications(id,user_id,type,title,content,data)
      SELECT gen_random_uuid(),u.id,d.kind,
        CASE WHEN d.kind='AUCTION_START_REMINDER' THEN 'Phiên đấu giá sắp bắt đầu' ELSE 'Phiên đấu giá sắp kết thúc' END,
        d.name||CASE WHEN d.kind='AUCTION_START_REMINDER' THEN ' sẽ mở trong vòng 10 phút.' ELSE ' còn không quá 5 phút trả giá.' END,
        jsonb_build_object('auctionId',d.id,'scheduledFor',d.scheduled)
      FROM due d JOIN interested i ON i.auction_id=d.id JOIN users u ON u.id=i.user_id
      WHERE u.status='ACTIVE' AND u.auction_reminders_enabled AND u.id<>d.seller_id
      ON CONFLICT DO NOTHING RETURNING user_id`);
    for (const row of result.rows) db.notificationUsers.add(row.user_id);
    return result.rowCount;
  });
}
