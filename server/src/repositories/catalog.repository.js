/**
 * Đọc/ghi PostgreSQL cho tra cứu sản phẩm/phiên, đăng bán, lịch sử và đăng ký tham gia; giữ kiểm
 * tra phụ thuộc dữ liệu ở tầng DB.
 */
import { AUCTION_RULES, nextBidMinimum } from "../domain/auction-rules.js";
import { z } from "zod";
import { pool, one, transaction, fail } from "../config/database.js";
import { pageOf } from "../validators/common.validator.js";
import { auctionPhase as phase } from "../domain/auction-state.js";
import { nearbyInput } from "../validators/location.validator.js";

export const selectAuction = `SELECT a.*,p.name,p.description,p.condition,p.seller_id,p.category_id,p.specifications,p.story,p.shipping_info,p.location_label,p.latitude,p.longitude,p.quality_requested,p.quality_verified,p.quality_reviewed_at,p.quality_review_note,
 c.name AS category,s.full_name AS seller,s.verified AS seller_verified,
 (SELECT image_url FROM product_images WHERE product_id=p.id ORDER BY sort_order LIMIT 1) AS image,
 (SELECT count(*)::int FROM bids WHERE auction_id=a.id) AS bid_count,
 (SELECT count(*)::int FROM deposits WHERE auction_id=a.id) AS deposit_count,
 (SELECT count(*)::int FROM auctions other WHERE other.product_id=a.product_id AND other.id<>a.id) AS other_auction_count
 FROM auctions a JOIN products p ON p.id=a.product_id JOIN categories c ON c.id=p.category_id JOIN users s ON s.id=p.seller_id`;

/**
 * Đọc danh sách đã duyệt theo bộ lọc, thứ tự và phân trang của catalog.
 */
export async function listAuctions(url) {
  const { page, limit } = pageOf(url);
  const status = z
    .enum(["ALL", "ACTIVE", "SCHEDULED", "ENDED"])
    .parse(url.searchParams.get("status") || "ALL");
  const sort = z
    .enum(["ending", "newest", "price-low", "price-high", "bids", "nearest"])
    .parse(url.searchParams.get("sort") || "ending");
  const nearby = nearbyInput(url);
  const qualityOnly =
    z.enum(["true", "false"]).parse(url.searchParams.get("qualityOnly") ?? "false") === "true";
  if (sort === "nearest" && !nearby) fail(422, "Chọn vị trí trước khi sắp xếp gần nhất.");
  const distance = `CASE WHEN $4::float8 IS NOT NULL AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL THEN
    6371.0088 * acos(least(1.0,greatest(-1.0,
      sin(radians(p.latitude))*sin(radians($4::float8)) +
      cos(radians(p.latitude))*cos(radians($4::float8))*cos(radians(p.longitude-$5::float8))
    ))) END`;
  const category = url.searchParams.get("category");
  if (category) z.string().uuid().parse(category);
  const search = (url.searchParams.get("search") || "").trim().slice(0, 200);
  const where = `a.approval_status='APPROVED' AND a.status<>'CANCELLED' AND (p.name ILIKE $1 OR p.description ILIKE $1) AND ($2::uuid IS NULL OR p.category_id=$2) AND ($3='ALL' OR ($3='ACTIVE' AND a.start_time<=now() AND a.end_time>now()) OR ($3='SCHEDULED' AND a.start_time>now()) OR ($3='ENDED' AND a.end_time<=now())) AND ($6::float8 IS NULL OR (${distance}) <= $6::float8) AND (NOT $7::boolean OR p.quality_verified)`;
  const args = [
    `%${search}%`,
    category,
    status,
    nearby?.latitude ?? null,
    nearby?.longitude ?? null,
    nearby?.radiusKm ?? null,
    qualityOnly,
  ];
  const total = await one(
    pool,
    `SELECT count(*)::int AS n FROM auctions a JOIN products p ON p.id=a.product_id WHERE ${where}`,
    args,
  );
  const order = {
    ending: `CASE WHEN a.start_time<=now() AND a.end_time>now() THEN 0 WHEN a.start_time>now() THEN 1 ELSE 2 END,
      CASE WHEN a.end_time>now() THEN a.end_time END ASC,
      CASE WHEN a.end_time<=now() THEN a.end_time END DESC`,
    newest: "a.created_at DESC",
    "price-low": "a.current_price ASC",
    "price-high": "a.current_price DESC",
    bids: "bid_count DESC",
    nearest: "distance_km ASC NULLS LAST",
  }[sort];
  const rows = (
    await pool.query(
      `${selectAuction.replace("SELECT a.*", `SELECT (${distance}) AS distance_km,a.*`)} WHERE ${where} ORDER BY ${order},a.id LIMIT $8 OFFSET $9`,
      [...args, limit, (page - 1) * limit],
    )
  ).rows;
  return {
    items: rows.map((a) => ({ ...a, phase: phase(a) })),
    pagination: {
      page,
      limit,
      total: total.n,
      totalPages: Math.ceil(total.n / limit),
    },
    serverTime: new Date().toISOString(),
  };
}
const historySQL = `SELECT b.id,b.amount,b.sequence,b.created_at,'Người tham gia '||upper(substr(md5(b.bidder_id::text||b.auction_id::text),1,6)) AS bidder_label FROM bids b WHERE b.auction_id=$1 ORDER BY b.sequence DESC`;
/**
 * Tạo sản phẩm, ảnh và cấu hình phiên trong cùng giao dịch; phiên mới cần được duyệt.
 */
export async function insertCatalogAuction(userId, input) {
  return transaction(async (db) => {
    if (
      !(await one(db, "SELECT id FROM categories WHERE id=$1 AND is_active=true", [
        input.categoryId,
      ]))
    )
      fail(422, "Danh mục không tồn tại.");
    const product = await one(
      db,
      "INSERT INTO products(id,seller_id,category_id,name,condition,description,specifications,story,shipping_info,location_label,latitude,longitude,quality_requested,updated_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,now()) RETURNING *",
      [
        userId,
        input.categoryId,
        input.name,
        input.condition,
        input.description,
        JSON.stringify(input.specifications),
        input.story,
        input.shippingInfo,
        input.location?.label ?? null,
        input.location?.latitude ?? null,
        input.location?.longitude ?? null,
        input.qualityRequested ?? false,
      ],
    );
    for (let i = 0; i < input.images.length; i++)
      await db.query(
        "INSERT INTO product_images(id,product_id,image_url,sort_order) VALUES(gen_random_uuid(),$1,$2,$3)",
        [product.id, input.images[i], i],
      );
    return one(
      db,
      "INSERT INTO auctions(id,product_id,starting_price,current_price,custom_increment,deposit_amount,start_time,end_time,updated_at) VALUES(gen_random_uuid(),$1,$2,$2,$3,$4,$5,$6,now()) RETURNING *",
      [
        product.id,
        input.startingPrice,
        input.customIncrement,
        input.depositAmount,
        input.startTime,
        input.endTime,
      ],
    );
  });
}
export const findSellerCatalogAuctions = (userId) =>
  pool
    .query(`${selectAuction} WHERE p.seller_id=$1 ORDER BY a.created_at DESC LIMIT 100`, [userId])
    .then((r) => r.rows.map((a) => ({ ...a, editable: canEditListing(a) })));

/** Cờ hỗ trợ UI; quyền sửa và điều kiện vẫn được kiểm tra lại sau khóa DB khi gửi. */
function canEditListing(a) {
  return (
    a.status === "SCHEDULED" &&
    !a.other_auction_count &&
    !a.bid_count &&
    !a.deposit_count &&
    (a.approval_status !== "APPROVED" || Date.parse(a.start_time) > Date.now())
  );
}
export const findUserBids = (userId) =>
  pool
    .query(
      "SELECT b.id,b.auction_id,b.amount,b.created_at,p.name FROM bids b JOIN auctions a ON a.id=b.auction_id JOIN products p ON p.id=a.product_id WHERE b.bidder_id=$1 ORDER BY b.sequence DESC LIMIT 100",
      [userId],
    )
    .then((r) => r.rows);
/**
 * Đọc giá, lịch sử và kết quả trong cùng snapshot DB để tránh màn hình ghép dữ liệu khác thời
 * điểm.
 */
export async function findCatalogDetails(id, viewer, url, historyOnly = false) {
  return transaction(async (db) => {
    // Keep the price, count, history and result in one MVCC snapshot while bids commit concurrently.
    await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const a = await one(db, `${selectAuction} WHERE a.id=$1`, [id]);
    if (!a) fail(404, "Không tìm thấy phiên đấu giá.");
    if (a.approval_status !== "APPROVED" && viewer?.id !== a.seller_id && viewer?.role !== "ADMIN")
      fail(404, "Không tìm thấy phiên đấu giá.");
    const { page, limit } = pageOf(url);
    const bids = (
      await db.query(`${historySQL} LIMIT $2 OFFSET $3`, [
        id,
        historyOnly ? limit : 20,
        historyOnly ? (page - 1) * limit : 0,
      ])
    ).rows;
    if (historyOnly)
      return {
        items: bids,
        pagination: {
          page,
          limit,
          total: a.bid_count,
          totalPages: Math.ceil(a.bid_count / limit),
        },
      };
    const images = (
      await db.query(
        "SELECT id,image_url,sort_order FROM product_images WHERE product_id=$1 ORDER BY sort_order,id",
        [a.product_id],
      )
    ).rows;
    const reviews =
      viewer?.id === a.seller_id || viewer?.role === "ADMIN"
        ? (
            await db.query(
              "SELECT status,reason,reviewed_at FROM auction_moderation_reviews WHERE auction_id=$1 ORDER BY created_at DESC",
              [id],
            )
          ).rows
        : [];
    const sellerStats = await one(
      db,
      `SELECT count(*)::int AS total_auctions,count(*) FILTER(WHERE a.status='ENDED')::int AS ended_auctions FROM auctions a JOIN products p ON p.id=a.product_id WHERE p.seller_id=$1 AND a.approval_status='APPROVED'`,
      [a.seller_id],
    );
    const participation = viewer
      ? await one(
          db,
          "SELECT status,amount,created_at,rules_version,rules_accepted_at FROM deposits WHERE auction_id=$1 AND user_id=$2",
          [id, viewer.id],
        )
      : null;
    const related = (
      await db.query(
        `${selectAuction} WHERE p.category_id=$1 AND a.id<>$2 AND a.approval_status='APPROVED' AND a.end_time>now() ORDER BY a.end_time LIMIT 4`,
        [a.category_id, id],
      )
    ).rows;
    const order = viewer
      ? await one(
          db,
          "SELECT id,status,payment_deadline,total_amount FROM orders WHERE auction_id=$1 AND (buyer_id=$2 OR seller_id=$2)",
          [id, viewer.id],
        )
      : null;
    const registered = await one(
      db,
      "SELECT count(*)::int AS total FROM deposits WHERE auction_id=$1",
      [id],
    );
    const winnerLabel = a.winner_id
      ? (
          await one(
            db,
            "SELECT 'Người tham gia '||upper(substr(md5($1::text||$2::text),1,6)) AS label",
            [a.winner_id, id],
          )
        ).label
      : null;
    const viewerBidderKey = viewer
      ? (await one(db, "SELECT md5($1::text||$2::text) AS label", [viewer.id, id])).label
      : null;
    return {
      ...a,
      viewerBidderKey,
      editable: viewer?.id === a.seller_id && canEditListing(a),
      rules: AUCTION_RULES,
      result:
        a.status === "ENDED"
          ? {
              auctionId: id,
              name: a.name,
              startTime: a.start_time,
              endTime: a.end_time,
              bidCount: a.bid_count,
              participantCount: registered.total,
              winnerLabel,
              winningAmount: a.winner_id ? a.current_price : null,
              outcome: a.winner_id ? "SOLD" : "NO_BIDS",
              rulesVersion: AUCTION_RULES.version,
            }
          : null,
      phase: phase(a),
      images,
      bids,
      reviews,
      sellerStats,
      participation,
      order,
      related,
      isLeading: viewer?.id === a.winner_id,
      isSeller: viewer?.id === a.seller_id,
      nextMinimum: nextBidMinimum(a),
      serverTime: new Date().toISOString(),
    };
  });
}
