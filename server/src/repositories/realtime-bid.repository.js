/**
 * Đọc/ghi PostgreSQL cho nhận giá mới với khóa DB, giới hạn thời gian và kiểm tra gửi trùng; giữ
 * kiểm tra phụ thuộc dữ liệu ở tầng DB.
 */
import { one, transaction, notify } from "../config/database.js";
import { fail } from "../utils/domain-error.js";
import { lockAuction, ensureOpen } from "./auction/locking.js";
import { publishAuction as publish } from "../realtime/events.js";
import { assertBidAmount } from "../domain/auction-rules.js";

/**
 * Khóa phiên, kiểm tra cọc/giá/giờ và requestKey trước khi ghi lượt; chỉ phát cập nhật sau giao
 * dịch thành công.
 */
export async function bid(id, user, amount, requestKey) {
  if (!user.verified) fail(403, "Tài khoản chưa được xác minh.");
  const result = await transaction(async (db) => {
    // Khóa dòng phiên buộc các lượt cạnh tranh kiểm tra lần lượt trên giá vừa được ghi mới nhất.
    const a = await lockAuction(db, id);
    const old = await one(db, "SELECT * FROM bids WHERE bidder_id=$1 AND request_key=$2", [
      user.id,
      requestKey,
    ]);
    if (old) {
      if (old.auction_id !== id || BigInt(old.amount) !== BigInt(amount))
        fail(409, "Mã yêu cầu đã dùng với nội dung khác.");
      return { accepted: old };
    }
    await ensureOpen(db, a);
    if (a.seller_id === user.id) fail(403, "Không được tự trả giá.");
    const deposit = await one(
      db,
      "SELECT id FROM deposits WHERE auction_id=$1 AND user_id=$2 AND status='HELD'",
      [id, user.id],
    );
    if (!deposit) fail(403, "Cần đặt cọc trước khi trả giá.");
    const previous = await one(db, "SELECT id FROM bids WHERE auction_id=$1 LIMIT 1", [id]);
    assertBidAmount(a, amount, !!previous);
    // Đọc giờ DB ngay lúc ghi, vì thời gian chờ khóa có thể kéo dài qua thời điểm đóng phiên.
    const accepted = await one(
      db,
      `WITH acceptance AS MATERIALIZED (SELECT clock_timestamp() AS at)
      INSERT INTO bids(id,auction_id,bidder_id,amount,request_key,created_at)
      SELECT gen_random_uuid(),$1,$2,$3,$4,at FROM acceptance WHERE at<$5::timestamptz RETURNING *`,
      [id, user.id, amount, requestKey, a.end_time],
    );
    if (!accepted) fail(409, "Phiên đã kết thúc trước khi máy chủ ghi nhận lượt trả giá.");
    await db.query(
      "UPDATE auctions SET current_price=$2,winner_id=$3,status='ACTIVE',updated_at=now() WHERE id=$1",
      [id, amount, user.id],
    );
    if (a.winner_id && a.winner_id !== user.id)
      await notify(
        db,
        a.winner_id,
        "OUTBID",
        "Bạn đã bị vượt giá",
        `Giá mới của phiên là ${amount} VND.`,
        { auctionId: id },
      );
    // Số lượt là phiên bản của luồng bid trong một phiên; lấy ngay khi vẫn giữ khóa dòng.
    // Chỉ gửi mã ẩn danh, không đưa bidder_id/request_key hoặc dữ liệu ví vào room công khai.
    const publicState = await one(
      db,
      `SELECT count(*)::int AS count,
       'Người tham gia '||upper(substr(md5($2::text||$1::text),1,6)) AS label,
       md5($2::text||$1::text) AS leader_key
       FROM bids WHERE auction_id=$1::uuid`,
      [id, user.id],
    );
    return {
      accepted,
      update: {
        kind: "bid",
        schemaVersion: 1,
        bidVersion: publicState.count,
        bidCount: publicState.count,
        leaderKey: publicState.leader_key,
        currentPrice: accepted.amount,
        nextMinimum: (BigInt(accepted.amount) + BigInt(a.custom_increment)).toString(),
        bid: {
          id: accepted.id,
          amount: accepted.amount,
          sequence: accepted.sequence,
          created_at: accepted.created_at.toISOString(),
          bidder_label: publicState.label,
        },
      },
    };
  });
  if (result.update) publish(id, result.update);
  return result.accepted;
}
