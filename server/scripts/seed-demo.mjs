/**
 * Thêm một đợt dữ liệu trình diễn có sản phẩm, bid, cọc và đơn nhất quán.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { pool, one, transaction } from "../src/config/database.js";
import { hashPassword } from "../src/utils/password.js";
import { demoCategories, demoPlaces } from "./demo-catalog.mjs";
import { assertSeedTarget } from "./seed-target.mjs";

const batch = process.argv.find((value) => value.startsWith("--batch="))?.slice(8) || "showcase-v1";
if (!/^[a-zA-Z0-9_-]{1,50}$/.test(batch))
  throw new Error("Tên batch chỉ gồm chữ, số, gạch ngang và gạch dưới.");
assertSeedTarget();
if (!process.env.SEED_PASSWORD || process.env.SEED_PASSWORD.length < 12)
  throw new Error("Cần SEED_PASSWORD ít nhất 12 ký tự trong .env.");
const DAY = 86400000,
  HOUR = 3600000,
  now = Date.now();
const at = (offset) => new Date(now + offset);
function id(key) {
  const h = createHash("sha256").update(`auction-demo:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
let created = 0,
  skipped = 0,
  bidCount = 0;

async function ledger(db, userId, auctionId, kind, amount, key, time = new Date()) {
  return one(
    db,
    "INSERT INTO wallet_transactions(id,user_id,auction_id,kind,amount,request_key,created_at) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(request_key) DO NOTHING RETURNING id",
    [id("ledger:" + key), userId, auctionId, kind, String(amount), id("request:" + key), time],
  );
}
async function user(db, email, name, role = "USER", verified = true) {
  await db.query(
    `INSERT INTO users(id,email,full_name,password_hash,role,verified,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,now()) ON CONFLICT(email) DO NOTHING`,
    [
      id("user:" + email),
      email,
      name,
      hashPassword(process.env.SEED_PASSWORD),
      role,
      verified,
      at(-30 * DAY),
    ],
  );
  const value = await one(
    db,
    "SELECT id,email,full_name,created_at,verified FROM users WHERE email=$1",
    [email],
  );
  await db.query("INSERT INTO wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING", [value.id]);
  return value;
}
async function fund(db, person) {
  const added = await ledger(
    db,
    person.id,
    null,
    "TOPUP",
    "100000000",
    `fund:${person.id}`,
    new Date(Math.max(now - 10 * DAY, new Date(person.created_at).getTime())),
  );
  if (added)
    await db.query(
      "UPDATE wallets SET balance=balance+100000000,updated_at=now() WHERE user_id=$1",
      [person.id],
    );
}
async function hold(db, auctionId, person, amount, time) {
  const wallet = await one(
    db,
    "UPDATE wallets SET balance=balance-$2,locked=locked+$2,updated_at=now() WHERE user_id=$1 AND balance>=$2 RETURNING user_id",
    [person.id, amount],
  );
  if (!wallet)
    throw new Error(`Ví ${person.email} không đủ tạo cọc mẫu. Nạp thêm tiền demo rồi chạy lại.`);
  await db.query(
    "INSERT INTO deposits(id,auction_id,user_id,amount,created_at) VALUES($1,$2,$3,$4,$5)",
    [id(`deposit:${auctionId}:${person.id}`), auctionId, person.id, amount, time],
  );
  await ledger(
    db,
    person.id,
    auctionId,
    "DEPOSIT_HOLD",
    amount,
    `hold:${auctionId}:${person.id}`,
    time,
  );
}
async function notification(db, userId, type, title, content, key, data) {
  await db.query(
    "INSERT INTO notifications(id,user_id,type,title,content,data,created_at) VALUES($1,$2,$3,$4,$5,$6,now()) ON CONFLICT(id) DO NOTHING",
    [id(`notice:${key}`), userId, type, title, content, JSON.stringify(data)],
  );
}

try {
  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext('auction-demo-seed'))");
    await user(db, "admin@auction.local", "Quản trị viên demo", "ADMIN");
    const baseSeller = await user(db, "seller@auction.local", "Người bán demo");
    const buyers = [
      await user(db, "buyer@auction.local", "Người mua demo"),
      await user(db, "buyer2@auction.local", "Người mua demo 2"),
    ];
    const names = [
      "Nguyễn Minh Anh",
      "Trần Hoàng Nam",
      "Lê Ngọc Mai",
      "Phạm Khánh Linh",
      "Đặng Tuấn Kiệt",
      "Võ Bảo Châu",
    ];
    for (let i = 0; i < names.length; i++)
      buyers.push(await user(db, `demo.buyer.${i + 1}@auction.local`, names[i], "USER", i < 5));
    const verifiedBuyers = buyers.filter((value) => value.verified);
    for (const person of verifiedBuyers) await fund(db, person);
    const historicalBuyers = verifiedBuyers.filter(
      (value) => new Date(value.created_at).getTime() < now - 8 * DAY,
    );
    if (historicalBuyers.length < 2)
      throw new Error("Cần ít nhất hai tài khoản demo lịch sử để tạo phiên đã thanh toán.");

    for (let c = 0; c < demoCategories.length; c++) {
      const group = demoCategories[c];
      const seller = await user(db, `demo.seller.${c + 1}@auction.local`, group.seller);
      const category = await one(
        db,
        `INSERT INTO categories(id,name,slug,updated_at) VALUES($1,$2,$3,now()) ON CONFLICT(slug) DO UPDATE SET slug=excluded.slug RETURNING id`,
        [
          id("category:" + group.category),
          group.category,
          group.category.toLowerCase().replace(/[^a-z]+/g, "-"),
        ],
      );
      for (let n = 0; n < group.items.length; n++) {
        const key = `${batch}:${c}:${n}`,
          auctionId = id("auction:" + key),
          productId = id("product:" + key);
        const place = demoPlaces[c];
        if (await one(db, "SELECT id FROM auctions WHERE id=$1", [auctionId])) {
          await db.query("UPDATE products SET shipping_info=$2 WHERE id=$1 AND shipping_info=$3", [
            productId,
            `Hỗ trợ nhận tại ${place.label} hoặc gửi đơn vị vận chuyển. Người mua và người bán thống nhất phí và lịch giao nhận sau khi thanh toán.`,
            "Hỗ trợ nhận trực tiếp tại TP. Hồ Chí Minh hoặc gửi đơn vị vận chuyển. Người mua và người bán thống nhất phí và lịch giao nhận sau khi thanh toán.",
          ]);
          await db.query(
            "UPDATE products SET location_label=$2,latitude=$3,longitude=$4 WHERE id=$1 AND latitude IS NULL AND longitude IS NULL",
            [productId, place.label, place.latitude + n * 0.001, place.longitude],
          );
          skipped++;
          continue;
        }
        const [name, price] = group.items[n];
        const increment = price >= 2000000 ? 100000 : price >= 700000 ? 50000 : 10000;
        const deposit = Math.floor(price / 10000) * 1000;
        const kind =
          n < 3
            ? "LIVE"
            : n === 3
              ? "SCHEDULED"
              : n === 4
                ? "PAID"
                : n === 5
                  ? "UNPAID"
                  : n === 6
                    ? "PENDING"
                    : "REJECTED";
        const historic = kind === "PAID" || kind === "UNPAID";
        const owner = historic || n % 2 ? seller : baseSeller;
        const start =
          kind === "SCHEDULED"
            ? at((c + 1) * 2 * HOUR)
            : kind === "PAID"
              ? at(-(c + 2) * DAY)
              : at(-3 * HOUR);
        const end =
          kind === "SCHEDULED"
            ? at((c + 1) * 2 * HOUR + 2 * DAY)
            : kind === "PAID"
              ? at(-(c + 1) * DAY)
              : kind === "UNPAID"
                ? at(-10 * 60000)
                : at((n + 1) * HOUR + c * 2 * HOUR);
        const approval = ["PENDING", "REJECTED"].includes(kind) ? kind : "APPROVED";
        const count =
          kind === "LIVE"
            ? n === 0
              ? 0
              : n === 1
                ? 5
                : 16
            : kind === "PAID"
              ? 7
              : kind === "UNPAID"
                ? 11
                : 0;
        const createdAt = new Date(Math.min(start.getTime() - HOUR, now - HOUR));
        const description = `${name} thuộc bộ sưu tập ${group.seller}. Sản phẩm có dấu vết sử dụng nhẹ và được mô tả rõ tình trạng để người mua cân nhắc trước khi tham gia.\n\nVui lòng xem toàn bộ ảnh, thông số và quy tắc đặt cọc. Có thể hẹn kiểm tra, đối chiếu phụ kiện khi giao nhận.\n\nDữ liệu mô phỏng phục vụ đồ án; ảnh minh họa có thể không trùng phiên bản sản phẩm.`;
        await db.query(
          "INSERT INTO products(id,seller_id,category_id,name,condition,description,specifications,story,shipping_info,created_at,location_label,latitude,longitude,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,now())",
          [
            productId,
            owner.id,
            category.id,
            name,
            n % 2 ? "Đã qua sử dụng, bảo quản tốt" : "Tình trạng tốt, có dấu vết sử dụng nhẹ",
            description,
            JSON.stringify({
              material: group.material,
              dimensions: group.dimensions,
              origin: group.origin,
              includes: "Sản phẩm và phụ kiện được nêu trong mô tả; hộp bảo quản nếu có.",
            }),
            `Một món đồ được lưu giữ cẩn thận tại ${group.seller}, nay tìm chủ nhân mới biết trân trọng giá trị sử dụng và câu chuyện của nó.`,
            `Hỗ trợ nhận tại ${place.label} hoặc gửi đơn vị vận chuyển. Người mua và người bán thống nhất phí và lịch giao nhận sau khi thanh toán.`,
            createdAt,
            place.label,
            place.latitude + n * 0.001,
            place.longitude,
          ],
        );
        for (let image = 0; image < 2; image++)
          await db.query(
            "INSERT INTO product_images(id,product_id,image_url,sort_order,created_at) VALUES($1,$2,$3,$4,$5)",
            [
              id(`image:${key}:${image}`),
              productId,
              `https://images.unsplash.com/${group.photos[(n + image) % group.photos.length]}?auto=format&fit=crop&w=1000&q=85`,
              image,
              createdAt,
            ],
          );
        await db.query(
          `INSERT INTO auctions(id,product_id,starting_price,current_price,custom_increment,deposit_amount,start_time,end_time,status,approval_status,created_at,updated_at) VALUES($1,$2,$3,$3,$4,$5,$6,$7,$8,$9,$10,now())`,
          [
            auctionId,
            productId,
            price,
            increment,
            deposit,
            start,
            end,
            historic ? "ENDED" : "SCHEDULED",
            approval,
            createdAt,
          ],
        );
        if (approval !== "PENDING")
          await db.query(
            "INSERT INTO auction_moderation_reviews(id,auction_id,reviewer_id,status,reason,reviewed_at,created_at) SELECT $1,$2,id,$3,$4,$5,$5 FROM users WHERE email=$6 AND role=$7",
            [
              id("review:" + key),
              auctionId,
              approval === "REJECTED" ? "REJECTED" : "APPROVED",
              approval === "REJECTED"
                ? "Cần bổ sung ảnh và mô tả tình trạng sản phẩm."
                : "Đã kiểm tra dữ liệu mô phỏng và duyệt phiên mẫu.",
              new Date(createdAt.getTime() + 10 * 60000),
              "admin@auction.local",
              "ADMIN",
            ],
          );
        const poolBuyers = kind === "PAID" ? historicalBuyers : verifiedBuyers;
        const participants = Array.from(
          { length: 3 },
          (_, i) => poolBuyers[(i + c) % poolBuyers.length],
        );
        let winner = null,
          current = price;
        if (count) {
          const availableStart = Math.max(
            start.getTime(),
            ...participants.map((value) => new Date(value.created_at).getTime() + 1000),
          );
          const until = Math.min(now - 60000, end.getTime() - 60000);
          const bidStart = Math.min(availableStart, until - count * 10000);
          for (const person of participants)
            await hold(db, auctionId, person, deposit, new Date(bidStart - 1000));
          for (let b = 0; b < count; b++) {
            winner = participants[b % participants.length];
            current = price + increment * b;
            await db.query(
              "INSERT INTO bids(id,auction_id,bidder_id,amount,request_key,created_at) VALUES($1,$2,$3,$4,$5,$6)",
              [
                id(`bid:${key}:${b}`),
                auctionId,
                winner.id,
                current,
                id(`bid-key:${key}:${b}`),
                new Date(bidStart + ((until - bidStart) * (b + 1)) / (count + 1)),
              ],
            );
            bidCount++;
          }
          await db.query(
            "UPDATE auctions SET current_price=$2,winner_id=$3,status=$4,updated_at=now() WHERE id=$1",
            [auctionId, current, winner.id, historic ? "ENDED" : "ACTIVE"],
          );
          await notification(
            db,
            winner.id,
            historic ? "WON" : "BID",
            "Cập nhật phiên đấu giá mẫu",
            historic
              ? `Bạn đã thắng ${name} với giá ${current.toLocaleString("vi-VN")} VND.`
              : `Bạn đang dẫn đầu ${name}.`,
            key,
            { auctionId },
          );
        }
        if (historic && winner) {
          for (const person of participants.filter((value) => value.id !== winner.id)) {
            await db.query(
              "UPDATE wallets SET balance=balance+$2,locked=locked-$2,updated_at=now() WHERE user_id=$1",
              [person.id, deposit],
            );
            await db.query(
              "UPDATE deposits SET status='REFUNDED',updated_at=$3 WHERE auction_id=$1 AND user_id=$2",
              [auctionId, person.id, end],
            );
            await ledger(
              db,
              person.id,
              auctionId,
              "DEPOSIT_REFUND",
              deposit,
              `refund:${key}:${person.id}`,
              end,
            );
          }
          const orderId = id("order:" + key),
            paidAt = new Date(end.getTime() + HOUR);
          await db.query(
            "INSERT INTO orders(id,auction_id,buyer_id,seller_id,total_amount,status,payment_deadline,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
            [
              orderId,
              auctionId,
              winner.id,
              owner.id,
              current,
              kind === "PAID" ? "PAID" : "PENDING_PAYMENT",
              new Date(end.getTime() + DAY),
              end,
              kind === "PAID" ? paidAt : end,
            ],
          );
          if (kind === "PAID") {
            // Phiên mẫu lịch sử đã cộng người bán ở dưới, không giải ngân lần nữa.
            await db.query(
              "UPDATE orders SET funds_status='RELEASED',platform_fee_bps=0,funds_released_at=$2 WHERE id=$1",
              [orderId, paidAt],
            );
            const funded = await one(
              db,
              "UPDATE wallets SET balance=balance-$2,locked=locked-$3,updated_at=now() WHERE user_id=$1 AND balance>=$2 RETURNING user_id",
              [winner.id, current - deposit, deposit],
            );
            if (!funded) throw new Error("Ví demo không đủ thanh toán đơn mẫu.");
            await db.query(
              "UPDATE wallets SET balance=balance+$2,updated_at=now() WHERE user_id=$1",
              [owner.id, current],
            );
            await db.query(
              "UPDATE deposits SET status='APPLIED',updated_at=$3 WHERE auction_id=$1 AND user_id=$2",
              [auctionId, winner.id, paidAt],
            );
            await ledger(db, winner.id, auctionId, "PAYMENT", current, "payment:" + key, paidAt);
            await ledger(db, owner.id, auctionId, "SALE", current, "sale:" + key, paidAt);
            await db.query(
              "INSERT INTO payments(id,order_id,payment_method,provider,amount,status,paid_at,created_at,updated_at) VALUES($1,$2,'WALLET','INTERNAL',$3,'SUCCESS',$4,$4,$4)",
              [id("payment:" + key), orderId, current, paidAt],
            );
          }
          await db.query(
            "INSERT INTO auction_status_histories(id,auction_id,from_status,to_status,reason,created_at) VALUES($1,$2,'ACTIVE','ENDED','Phiên lịch sử mô phỏng phục vụ đồ án.',$3)",
            [id("status:" + key), auctionId, end],
          );
        }
        if (approval === "APPROVED")
          await db.query(
            "INSERT INTO watchlists(user_id,auction_id,created_at) VALUES($1,$2,now()) ON CONFLICT DO NOTHING",
            [buyers[c % 2].id, auctionId],
          );
        created++;
      }
    }
  });
  console.log(
    `Dữ liệu mẫu ${batch}: thêm ${created} sản phẩm/phiên, ${bidCount} lượt trả giá; bỏ qua ${skipped} phiên đã có.`,
  );
  console.log(
    "Có 6 danh mục, phiên đang mở/sắp mở/đã kết thúc/chờ duyệt/từ chối, 12 đơn lịch sử, ví và cọc.",
  );
  console.log(
    "Người mua demo đã xác minh được cộng 100 triệu VND đúng một lần, có sổ giao dịch. Không reset dữ liệu hiện có.",
  );
} finally {
  await pool.end();
}
