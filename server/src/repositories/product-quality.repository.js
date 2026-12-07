/** Admin kiểm chất lượng riêng sau duyệt đăng; khóa phiên/sản phẩm để không cấp tick cho nội dung vừa bị sửa. */
import { one, transaction, notify, fail } from "../config/database.js";
export function verifyProductQuality(auctionId, reviewerId, input) {
  return transaction(async (db) => {
    const a = await one(
      db,
      "SELECT a.id,a.product_id,a.approval_status,a.status,p.seller_id,p.name,p.quality_requested,p.quality_verified,p.quality_review_note FROM auctions a JOIN products p ON p.id=a.product_id WHERE a.id=$1 FOR UPDATE OF a,p",
      [auctionId],
    );
    if (!a) fail(404, "Không tìm thấy sản phẩm/phiên đấu giá.");
    if (!a.quality_requested)
      fail(409, "Người bán chưa yêu cầu xác minh chất lượng cho sản phẩm này.");
    if (a.approval_status !== "APPROVED" || a.status === "CANCELLED")
      fail(409, "Cần duyệt đăng bán trước khi xác minh chất lượng.");
    if (a.quality_verified === input.verified && a.quality_review_note === input.reason) return a;
    const product = await one(
      db,
      "UPDATE products SET quality_verified=$2,quality_reviewed_at=clock_timestamp(),quality_reviewer_id=$3,quality_review_note=$4,updated_at=now() WHERE id=$1 RETURNING id,quality_requested,quality_verified,quality_reviewed_at,quality_review_note",
      [a.product_id, input.verified, reviewerId, input.reason],
    );
    await notify(
      db,
      a.seller_id,
      "PRODUCT_QUALITY",
      input.verified ? "Sản phẩm đã được xác minh chất lượng" : "Kết quả xác minh chất lượng",
      `${a.name}: ${input.reason}`,
      { auctionId, productId: a.product_id, qualityVerified: input.verified },
    );
    return product;
  });
}
