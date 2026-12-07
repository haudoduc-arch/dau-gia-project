/** Tạo tài khoản/đơn giao nhận mô phỏng hai chiều, idempotent; không gửi email hoặc tạo chứng cứ xác thực giả. */
import "dotenv/config";
import pg from "pg";
import { createHash } from "node:crypto";
import { hashPassword } from "../src/utils/password.js";

const arg = (name) => process.argv.find((v) => v.startsWith(`--${name}=`))?.slice(name.length + 3);
const production = process.argv.includes("--production"),
  accountOnly = process.argv.includes("--account-only");
const email = arg("email");
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  throw Error("Cần --email của tài khoản đối ứng.");
const url = new URL(production ? process.env.DATABASE_PROD : process.env.DATABASE_URL);
if (production) {
  if (
    url.hostname !== "dpg-dc96v7l9el5s73aqtkvg-a.singapore-postgres.render.com" ||
    url.pathname !== "/auction_2bel"
  )
    throw Error("Sai DB production dự kiến");
  if (!accountOnly) {
    const expected = arg("expected-commit");
    if (!/^[a-f0-9]{40}$/.test(expected || ""))
      throw Error("Cần --expected-commit đầy đủ của bản BE đã deploy có giữ tiền.");
    const response = await fetch("https://auctionweb-api.onrender.com/api/health", {
      signal: AbortSignal.timeout(20000),
    });
    if ((await response.json()).data?.deployment?.commit !== expected)
      throw Error(
        "BE online chưa chạy commit dự kiến. Chưa tạo đơn HELD để tránh bản cũ xử lý sai giải ngân.",
      );
  }
} else if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  throw Error("Chỉ local DB hoặc --production được kiểm tra rõ.");
url.searchParams.delete("sslmode");
const pool = new pg.Pool({
  connectionString: url.toString(),
  ...(production ? { ssl: { rejectUnauthorized: true } } : {}),
  connectionTimeoutMillis: 12000,
});
const db = await pool.connect(),
  one = async (sql, args = []) => (await db.query(sql, args)).rows[0];
const demoEmail = "giaonhan.demo@auction.local",
  password = process.env.DELIVERY_DEMO_PASSWORD || "GiaoNhanDemo2026!";
if (password.length < 12) throw Error("Mật khẩu demo cần ít nhất 12 ký tự");
let target,
  created = 0,
  skipped = 0;
const id = (key) => {
  const h = createHash("sha256").update(`delivery-demo-v1:${target.id}:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
try {
  await db.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["delivery-demo:" + email]);
  target = await one("SELECT * FROM users WHERE email=$1 AND status='ACTIVE' FOR NO KEY UPDATE", [
    email,
  ]);
  if (!target || target.role !== "USER")
    throw Error("Không tìm thấy người dùng đối ứng đang hoạt động");
  const demoId = id("user");
  const collision = await one("SELECT id FROM users WHERE email=$1", [demoEmail]);
  if (collision && collision.id !== demoId)
    throw Error("Email demo đã thuộc fixture khác; không ghi đè");
  await db.query(
    "INSERT INTO users(id,email,password_hash,full_name,role,verified,email_verification_required,created_at,updated_at) VALUES($1,$2,$3,'Tài khoản demo giao nhận','USER',true,false,now()-interval '30 minutes',now()) ON CONFLICT(id) DO NOTHING",
    [demoId, demoEmail, hashPassword(password)],
  );
  // Email .local không có inbox: không ghi email_verified_at hoặc auth_identities giả.
  await db.query("INSERT INTO wallets(user_id) VALUES($1) ON CONFLICT DO NOTHING", [demoId]);
  const wallet = await one("SELECT * FROM wallets WHERE user_id=$1 FOR UPDATE", [demoId]);
  const fund = await one(
    "INSERT INTO wallet_transactions(id,user_id,kind,amount,request_key) VALUES($1,$2,'TOPUP',2000000,$3) ON CONFLICT(request_key) DO NOTHING RETURNING id",
    [id("fund"), demoId, id("fund-request")],
  );
  if (fund)
    await db.query("UPDATE wallets SET balance=balance+2000000,updated_at=now() WHERE user_id=$1", [
      demoId,
    ]);
  const rows = [];
  if (!accountOnly) {
    const schema = await one(
      "SELECT 1 AS ok FROM information_schema.columns WHERE table_schema='public' AND table_name='orders' AND column_name='funds_status'",
    );
    if (!schema) throw Error("Chưa migrate cơ chế giữ tiền");
    const other = await one(
      "SELECT id,created_at FROM users WHERE email='buyer@auction.local' AND status='ACTIVE'",
    );
    const admin = await one(
      "SELECT id FROM users WHERE email='admin@auction.local' AND role='ADMIN'",
    );
    const category = await one(
      "SELECT id FROM categories WHERE is_active=true ORDER BY name LIMIT 1",
    );
    if (!other || !admin || !category || other.id === target.id)
      throw Error("Thiếu tài khoản/danh mục đối ứng demo");
    const parties = [demoId, target.id, other.id].sort();
    const before = (
      await db.query(
        "SELECT user_id,balance,locked FROM wallets WHERE user_id=ANY($1::uuid[]) ORDER BY user_id FOR UPDATE",
        [parties],
      )
    ).rows;
    if (before.length !== 3) throw Error("Thiếu ví đối ứng");
    const beforeMoney = before.reduce((n, w) => n + BigInt(w.balance) + BigInt(w.locked), 0n);
    const dbTime = await one("SELECT clock_timestamp() AS now");
    const now = new Date(dbTime.now).getTime();
    const start = Math.max(
      now - 25 * 60000,
      new Date(target.created_at).getTime() + 1000,
      new Date(other.created_at).getTime() + 1000,
    );
    if (now - start < 5 * 60000) throw Error("Tài khoản đối ứng quá mới, thử lại sau 5 phút");
    const at = (f) => new Date(start + (now - start) * f);
    const configs = [
      {
        key: "buy-ready",
        title: "Bạn mua — chờ tài khoản demo gửi hàng",
        buyer: target.id,
        seller: demoId,
        total: 240000,
        deposit: 40000,
        state: "READY",
      },
      {
        key: "buy-shipped",
        title: "Bạn mua — xác nhận nhận để demo nhận tiền",
        buyer: target.id,
        seller: demoId,
        total: 360000,
        deposit: 60000,
        state: "SHIPPED",
      },
      {
        key: "sell-ready",
        title: "Bạn bán — gửi hàng cho tài khoản demo",
        buyer: demoId,
        seller: target.id,
        total: 320000,
        deposit: 50000,
        state: "READY",
      },
      {
        key: "sell-shipped",
        title: "Bạn bán — demo xác nhận để bạn nhận tiền",
        buyer: demoId,
        seller: target.id,
        total: 480000,
        deposit: 80000,
        state: "SHIPPED",
      },
      {
        key: "email-payment",
        title: "Bạn mua — thử xác nhận email và thanh toán",
        buyer: target.id,
        seller: demoId,
        total: 150000,
        deposit: 25000,
        state: "UNPAID",
      },
    ];
    async function move(userId, balance, locked) {
      const w = await one(
        "UPDATE wallets SET balance=balance+$2,locked=locked+$3,updated_at=now() WHERE user_id=$1 AND balance+$2>=0 AND locked+$3>=0 RETURNING user_id",
        [userId, balance, locked],
      );
      if (!w) throw Error("Ví demo không đủ tiền; rollback toàn bộ");
    }
    async function ledger(key, who, auction, kind, amount, time) {
      await db.query(
        "INSERT INTO wallet_transactions(id,user_id,auction_id,kind,amount,request_key,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [id("ledger:" + key), who, auction, kind, amount, id("req:" + key), time],
      );
    }
    let newHeld = 0n;
    for (const c of configs) {
      const auction = id("auction:" + c.key),
        product = id("product:" + c.key),
        order = id("order:" + c.key);
      if (await one("SELECT id FROM auctions WHERE id=$1", [auction])) {
        skipped++;
        continue;
      }
      const paid = c.state !== "UNPAID",
        starting = c.total - 40000;
      await db.query(
        "INSERT INTO products(id,seller_id,category_id,name,condition,description,shipping_info,specifications,created_at,updated_at) VALUES($1,$2,$3,$4,'Mẫu thử nghiệm',$5,$6,$7,$8,$8)",
        [
          product,
          c.seller,
          category.id,
          "[DEMO GIAO NHẬN] " + c.title,
          "Dữ liệu mô phỏng hai chiều, không có giao dịch ngân hàng hoặc giao hàng thật. Các đơn đã trả được dựng để thử giao nhận, không giả mạo xác nhận email.",
          "Chỉ kiểm thử trên web. Không giao hàng thực tế.",
          JSON.stringify({ demo: true, batch: "delivery-demo-v1", key: c.key }),
          at(0.01),
        ],
      );
      await db.query(
        "INSERT INTO product_images(id,product_id,image_url,sort_order,created_at) VALUES($1,$2,$3,0,$4)",
        [
          id("image:" + c.key),
          product,
          "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=80",
          at(0.01),
        ],
      );
      await db.query(
        "INSERT INTO auctions(id,product_id,starting_price,current_price,custom_increment,deposit_amount,start_time,end_time,status,approval_status,winner_id,created_at,updated_at) VALUES($1,$2,$3,$4,10000,$5,$6,$7,'ENDED','APPROVED',$8,$9,$7)",
        [auction, product, starting, c.total, c.deposit, at(0.1), at(0.6), c.buyer, at(0.01)],
      );
      await db.query(
        "INSERT INTO auction_moderation_reviews(id,auction_id,reviewer_id,status,reason,reviewed_at,created_at) VALUES($1,$2,$3,'APPROVED','Dữ liệu mô phỏng phục vụ test giao nhận',$4,$4)",
        [id("review:" + c.key), auction, admin.id, at(0.05)],
      );
      for (const who of [c.buyer, other.id]) {
        await move(who, -c.deposit, c.deposit);
        await db.query(
          "INSERT INTO deposits(id,auction_id,user_id,amount,status,created_at,updated_at) VALUES($1,$2,$3,$4,'HELD',$5,$5)",
          [id(`deposit:${c.key}:${who}`), auction, who, c.deposit, at(0.08)],
        );
        await ledger(`hold:${c.key}:${who}`, who, auction, "DEPOSIT_HOLD", c.deposit, at(0.08));
      }
      for (let n = 0; n < 5; n++)
        await db.query(
          "INSERT INTO bids(id,auction_id,bidder_id,amount,request_key,created_at) VALUES($1,$2,$3,$4,$5,$6)",
          [
            id(`bid:${c.key}:${n}`),
            auction,
            n % 2 ? other.id : c.buyer,
            starting + n * 10000,
            id(`bidreq:${c.key}:${n}`),
            at(0.15 + n * 0.08),
          ],
        );
      await move(other.id, c.deposit, -c.deposit);
      await db.query("UPDATE deposits SET status='REFUNDED',updated_at=$2 WHERE id=$1", [
        id(`deposit:${c.key}:${other.id}`),
        at(0.6),
      ]);
      await ledger("refund:" + c.key, other.id, auction, "DEPOSIT_REFUND", c.deposit, at(0.6));
      await db.query(
        "INSERT INTO auction_status_histories(id,auction_id,from_status,to_status,reason,created_at) VALUES($1,$2,'ACTIVE','ENDED','Phiên mô phỏng giao nhận hai chiều',$3)",
        [id("end:" + c.key), auction, at(0.6)],
      );
      await db.query(
        "INSERT INTO orders(id,auction_id,buyer_id,seller_id,total_amount,status,funds_status,funds_held_at,payment_deadline,delivery_status,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)",
        [
          order,
          auction,
          c.buyer,
          c.seller,
          c.total,
          paid ? "PAID" : "PENDING_PAYMENT",
          paid ? "HELD" : "NOT_PAID",
          paid ? at(0.7) : null,
          new Date(now + 86400000),
          paid ? c.state : "AWAITING_DETAILS",
          at(0.6),
          at(0.7),
        ],
      );
      if (paid) {
        await move(c.buyer, -(c.total - c.deposit), -c.deposit);
        newHeld += BigInt(c.total);
        await db.query("UPDATE deposits SET status='APPLIED',updated_at=$2 WHERE id=$1", [
          id(`deposit:${c.key}:${c.buyer}`),
          at(0.7),
        ]);
        await ledger("payment:" + c.key, c.buyer, auction, "PAYMENT", c.total, at(0.7));
        // Người bán chưa được cộng tiền. Không chèn SALE hay vé xác thực Firebase giả.
        await db.query(
          "INSERT INTO payments(id,order_id,payment_method,provider,amount,status,paid_at,created_at,updated_at) VALUES($1,$2,'WALLET','INTERNAL',$3,'SUCCESS',$4,$4,$4)",
          [id("payment:" + c.key), order, c.total, at(0.7)],
        );
        await db.query(
          "UPDATE orders SET recipient_name='Người nhận demo',recipient_phone='0000000000',delivery_address='Địa chỉ demo tại TP. Hồ Chí Minh — không giao hàng thật' WHERE id=$1",
          [order],
        );
        await db.query(
          "INSERT INTO order_delivery_events(id,order_id,actor_id,status,note,created_at) VALUES($1,$2,$3,'READY','Dữ liệu demo: đã nhập địa chỉ',$4)",
          [id("ready:" + c.key), order, c.buyer, at(0.75)],
        );
        if (c.state === "SHIPPED") {
          await db.query(
            "UPDATE orders SET carrier='Giao nhận mô phỏng',tracking_code=$2,shipped_at=$3 WHERE id=$1",
            [order, "DEMO-" + c.key, at(0.8)],
          );
          await db.query(
            "INSERT INTO order_delivery_events(id,order_id,actor_id,status,note,created_at) VALUES($1,$2,$3,'SHIPPED','Dữ liệu demo: đã gửi hàng',$4)",
            [id("ship:" + c.key), order, c.seller, at(0.8)],
          );
        }
      }
      for (const who of [c.buyer, c.seller])
        await db.query(
          "INSERT INTO notifications(id,user_id,type,title,content,data) VALUES($1,$2,'DEMO_DELIVERY',$3,$4,$5)",
          [
            id(`notice:${c.key}:${who}`),
            who,
            "[DEMO] " + c.title,
            paid
              ? "Tiền đang được hệ thống giữ; người mua nhận hàng mới cộng ví người bán."
              : "Thử bước gửi email và thanh toán bằng tài khoản email thật.",
            JSON.stringify({ auctionId: auction, orderId: order, demo: true }),
          ],
        );
      rows.push({
        scenario: c.key,
        orderId: order,
        auctionId: auction,
        funds: paid ? "HELD" : "NOT_PAID",
        amount: c.total,
      });
      created++;
    }
    const after = (
      await db.query("SELECT balance,locked FROM wallets WHERE user_id=ANY($1::uuid[])", [parties])
    ).rows;
    if (
      after.reduce((n, w) => n + BigInt(w.balance) + BigInt(w.locked), 0n) + newHeld !==
      beforeMoney
    )
      throw Error("Đối soát tổng ví + tiền giữ thất bại");
  }
  await db.query("COMMIT");
  console.log(
    JSON.stringify({ demoEmail, accountCreated: !collision, created, skipped, orders: rows }),
  );
} catch (error) {
  await db.query("ROLLBACK");
  console.error(
    JSON.stringify({
      code: error.code,
      message: error.code ? "DB operation failed; rolled back" : error.message,
    }),
  );
  process.exitCode = 1;
} finally {
  db.release();
  await pool.end();
}
