/** Sửa toàn bộ sản phẩm/ảnh/phiên trong một transaction; cùng khóa phiên với luồng giữ cọc. */
import { one, transaction, fail } from "../config/database.js";

export async function updateListing(id, user, input) {
  return transaction(async (db) => {
    const a = await one(
      db,
      `SELECT a.*,p.seller_id FROM auctions a JOIN products p ON p.id=a.product_id
      WHERE a.id=$1 FOR UPDATE OF a,p`,
      [id],
    );
    if (!a) fail(404, "Không tìm thấy phiên đấu giá.");
    if (a.seller_id !== user.id) fail(403, "Chỉ người bán được sửa sản phẩm của mình.");
    // Không sửa metadata dùng chung với phiên cũ, tránh thay đổi nội dung lịch sử đã công bố.
    if (
      await one(db, "SELECT id FROM auctions WHERE product_id=$1 AND id<>$2 LIMIT 1", [
        a.product_id,
        id,
      ])
    )
      fail(409, "Sản phẩm đã có phiên đấu giá khác. Hãy đăng sản phẩm mới để giữ nguyên lịch sử.");
    const { locked } = await one(
      db,
      `SELECT EXISTS(SELECT 1 FROM bids WHERE auction_id=$1)
      OR EXISTS(SELECT 1 FROM deposits WHERE auction_id=$1) AS locked`,
      [id],
    );
    const { started } = await one(db, "SELECT $1::timestamptz<=clock_timestamp() AS started", [
      a.start_time,
    ]);
    // Phiên chưa được duyệt có thể sửa lịch đã quá hạn; phiên đã mở công khai không được đổi luật.
    if (locked || a.status !== "SCHEDULED" || (a.approval_status === "APPROVED" && started))
      fail(409, "Phiên đã mở hoặc có người đặt cọc/trả giá, không thể chỉnh sửa.");
    if (
      !(await one(db, "SELECT id FROM categories WHERE id=$1 AND is_active=true", [
        input.categoryId,
      ]))
    )
      fail(422, "Danh mục không tồn tại hoặc đã ngừng sử dụng.");
    await db.query(
      `UPDATE products SET category_id=$2,name=$3,condition=$4,description=$5,
      story=$6,shipping_info=$7,specifications=$8,location_label=$9,latitude=$10,longitude=$11,quality_requested=$12,
      quality_verified=false,quality_reviewed_at=NULL,quality_reviewer_id=NULL,quality_review_note='',updated_at=now() WHERE id=$1`,
      [
        a.product_id,
        input.categoryId,
        input.name,
        input.condition,
        input.description,
        input.story,
        input.shippingInfo,
        JSON.stringify(input.specifications),
        input.location?.label ?? null,
        input.location?.latitude ?? null,
        input.location?.longitude ?? null,
        input.qualityRequested ?? false,
      ],
    );
    await db.query("DELETE FROM product_images WHERE product_id=$1", [a.product_id]);
    for (const [index, url] of input.images.entries())
      await db.query(
        "INSERT INTO product_images(id,product_id,image_url,sort_order) VALUES(gen_random_uuid(),$1,$2,$3)",
        [a.product_id, url, index],
      );
    return one(
      db,
      `UPDATE auctions SET starting_price=$2,current_price=$2,custom_increment=$3,deposit_amount=$4,
      start_time=$5,end_time=$6,approval_status='PENDING',winner_id=NULL,updated_at=now() WHERE id=$1 RETURNING *`,
      [
        id,
        input.startingPrice,
        input.customIncrement,
        input.depositAmount,
        input.startTime,
        input.endTime,
      ],
    );
  });
}
