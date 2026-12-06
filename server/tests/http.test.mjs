/**
 * Kiểm thử nghiệp vụ/API với dữ liệu riêng; xem từng tên test để biết điều kiện đang được xác
 * minh.
 */
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { io } from "socket.io-client";
import { pool, one } from "../lib/db.js";
import { hashPassword } from "../lib/auth.js";
import { reportCsv } from "../src/services/auction-report.service.js";

const base = "http://127.0.0.1:5107";
let child, socket, auction, category;
let serverLog = "";
const created = [],
  extraAuctions = [];
const password = "IntegrationPass123!";
if (!["localhost", "127.0.0.1", "::1"].includes(new URL(process.env.DATABASE_URL).hostname))
  throw new Error("Local test DB required");
async function request(path, body, token) {
  const r = await fetch(base + "/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const raw = await r.text();
  try {
    return { status: r.status, ...JSON.parse(raw) };
  } catch {
    throw new Error(path + ": " + raw + "\n" + serverLog);
  }
}
test.before(async () => {
  child = spawn(process.execPath, ["scripts/start.mjs"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: "5107", ENABLE_DEMO_TOPUP: "true" },
    stdio: "pipe",
  });
  child.stderr.on("data", (d) => (serverLog += d));
  child.stdout.on("data", (d) => (serverLog += d));
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(base + "/api/health");
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("HTTP server did not start: " + serverLog);
});
test.after(async () => {
  socket?.disconnect();
  child?.kill();
  for (const a of [auction, ...extraAuctions].filter(Boolean)) {
    for (const table of [
      "bids",
      "deposits",
      "wallet_transactions",
      "auction_moderation_reviews",
      "auction_status_histories",
    ])
      await pool.query(`DELETE FROM ${table} WHERE auction_id=$1`, [a.id]);
    await pool.query("DELETE FROM product_images WHERE product_id=$1", [a.product_id]);
    await pool.query("DELETE FROM auctions WHERE id=$1", [a.id]);
    await pool.query("DELETE FROM products WHERE id=$1", [a.product_id]);
  }
  if (category) await pool.query("DELETE FROM categories WHERE id=$1", [category]);
  if (created.length) {
    for (const table of ["wallet_transactions", "refresh_tokens", "notifications", "watchlists"])
      await pool.query(`DELETE FROM ${table} WHERE user_id=ANY($1::uuid[])`, [created]);
    await pool.query("DELETE FROM wallets WHERE user_id=ANY($1::uuid[])", [created]);
    await pool.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [created]);
  }
  await pool.end();
});
test("HTTP auth → moderation → verification → wallet → deposit → bid → WebSocket → logout", async () => {
  const adminId = randomUUID();
  created.push(adminId);
  await pool.query(
    `INSERT INTO users(id,email,password_hash,full_name,role,verified,updated_at) VALUES($1,$2,$3,'Test admin','ADMIN',true,now())`,
    [adminId, adminId + "@test.invalid", hashPassword(password)],
  );
  await pool.query("INSERT INTO wallets(user_id) VALUES($1)", [adminId]);
  const admin = (await request("auth/login", { email: adminId + "@test.invalid", password })).data;
  async function register() {
    const r = await request("auth/register", {
      email: randomUUID() + "@test.invalid",
      password,
      fullName: "Test user",
    });
    assert.equal(r.status, 201);
    created.push(r.data.user.id);
    assert.equal(r.data.token, undefined);
    await pool.query("UPDATE users SET email_verified_at=now() WHERE id=$1", [r.data.user.id]);
    return (await request("auth/login", { email: r.data.user.email, password })).data;
  }
  const seller = await register(),
    buyer = await register();
  assert.equal((await request("products", {}, seller.token)).status, 403);
  assert.equal((await request("auctions", {}, seller.token)).status, 403);
  assert.equal((await request(`orders/${randomUUID()}/pay`, {}, buyer.token)).status, 403);
  // Chỉ xác thực fixture test local; không tự nâng trạng thái tài khoản mẫu/production.
  await pool.query("UPDATE users SET email_verified_at=now(),verified=true WHERE id=$1", [
    seller.user.id,
  ]);
  assert.equal((await request("admin/stats", undefined, buyer.token)).status, 403);
  const statistics = (await request("admin/stats", undefined, admin.token)).data;
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
  });
  assert.deepEqual(
    statistics.daily.map((item) => item.day),
    Array.from({ length: 7 }, (_, i) =>
      formatter.format(new Date(Date.now() - (6 - i) * 86400000)),
    ),
  );
  category = randomUUID();
  await pool.query(
    "INSERT INTO categories(id,name,slug,updated_at) VALUES($1,'HTTP test',$2,now())",
    [category, category],
  );
  const input = {
    categoryId: category,
    name: "HTTP test product",
    condition: "Good",
    description: "Detailed description",
    story: "Product history",
    shippingInfo: "Delivery by agreement",
    specifications: { material: "Steel", dimensions: "36mm", origin: "Japan", includes: "Box" },
    images: ["https://example.com/watch.jpg"],
    startingPrice: "1000000",
    customIncrement: "50000",
    depositAmount: "100000",
    startTime: new Date(Date.now() - 60000).toISOString(),
    endTime: new Date(Date.now() + 3600000).toISOString(),
  };
  const createdAuction = await request("auctions", input, seller.token);
  assert.equal(createdAuction.status, 201);
  auction = createdAuction.data;
  assert.equal((await request("auctions/" + auction.id)).status, 404);
  assert.equal((await request("auctions/" + auction.id, undefined, seller.token)).status, 200);
  assert.equal((await request("auctions/rules")).data.method, "MANUAL_ASCENDING");
  assert.equal(
    (await request("auctions/" + auction.id + "/result", undefined, seller.token)).status,
    409,
  );
  assert.equal((await request("products")).status, 200); // Original Prisma MVC controller remains reachable.
  assert.equal(
    (
      await request(
        `admin/auctions/${auction.id}/review`,
        { status: "APPROVED", reason: "Test approved" },
        admin.token,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        `auctions/${auction.id}/join`,
        { acceptRules: true, rulesVersion: "2026-12-04" },
        buyer.token,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        `bids/auctions/${auction.id}`,
        { amount: "1000000", requestKey: randomUUID() },
        buyer.token,
      )
    ).status,
    403,
  ); // Old route must not bypass verification/deposit.
  assert.equal(
    (await request(`admin/users/${buyer.user.id}/verify`, { verified: true }, admin.token)).status,
    200,
  );
  assert.equal(
    (
      await request(
        `auctions/${auction.id}/join`,
        { acceptRules: true, rulesVersion: "2026-12-04" },
        buyer.token,
      )
    ).status,
    409,
  );
  const topup = { amount: "2000000", requestKey: randomUUID() };
  assert.equal((await request("wallet/topups", topup, buyer.token)).status, 201);
  await request("wallet/topups", topup, buyer.token);
  assert.equal((await request("wallet", undefined, buyer.token)).data.balance, "2000000");
  assert.equal(
    (
      await request(
        `auctions/${auction.id}/join`,
        { acceptRules: true, rulesVersion: "2026-12-04" },
        buyer.token,
      )
    ).status,
    200,
  );
  socket = io(base, { transports: ["websocket"] });
  await new Promise((resolve, reject) => {
    socket.on("connect", resolve);
    socket.on("connect_error", reject);
    setTimeout(() => reject(new Error("Socket connection timeout")), 10000).unref();
  });
  await new Promise((resolve) => socket.emit("auction:join", auction.id, resolve));
  const notification = new Promise((resolve, reject) => {
    socket.once("auction:updated", resolve);
    setTimeout(() => reject(new Error("Bid broadcast timeout")), 10000).unref();
  });
  const bidEvents = [];
  socket.on("auction:updated", (event) => bidEvents.push(event));
  const bidKey = randomUUID();
  const b = await request(
    `auctions/${auction.id}/bids`,
    { amount: "1000000", requestKey: bidKey },
    buyer.token,
  );
  assert.equal(b.status, 201);
  const event = await notification;
  assert.equal(event.auctionId, auction.id);
  assert.equal(event.kind, "bid");
  assert.equal(event.schemaVersion, 1);
  assert.equal(event.bidVersion, 1);
  assert.equal(event.bidCount, 1);
  assert.equal(event.currentPrice, "1000000");
  assert.equal(event.nextMinimum, "1050000");
  assert.equal(event.bid.id, b.data.id);
  assert.match(event.leaderKey, /^[a-f0-9]{32}$/);
  assert.equal(event.bid.request_key, undefined);
  assert.equal(event.bid.bidder_id, undefined);
  assert.equal(event.bid.email, undefined);
  // Nhận được event thì một connection khác phải đọc thấy bid đã commit.
  assert.equal(
    (await one(pool, "SELECT amount FROM bids WHERE id=$1", [event.bid.id])).amount,
    event.currentPrice,
  );
  const retry = await request(
    `auctions/${auction.id}/bids`,
    { amount: "1000000", requestKey: bidKey },
    buyer.token,
  );
  assert.equal(retry.data.id, b.data.id);
  const rejected = await request(
    `auctions/${auction.id}/bids`,
    { amount: "1000001", requestKey: randomUUID() },
    buyer.token,
  );
  assert.equal(rejected.status, 409);
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(bidEvents.length, 1, "Không phát lại cho retry hoặc bid bị từ chối");
  assert.equal((await request("auctions/" + auction.id)).data.bid_count, 1);
  const detail = (await request("auctions/" + auction.id, undefined, buyer.token)).data;
  assert.equal(detail.images.length, 1);
  assert.equal(detail.specifications.material, "Steel");
  assert.equal(detail.participation.status, "HELD");
  assert.equal(detail.isLeading, true);
  assert.equal(detail.viewerBidderKey, event.leaderKey);
  assert.equal(
    (await request("auth/email/config")).data.projectId,
    process.env.FIREBASE_PROJECT_ID || "do-an-dau-gia",
  );
  assert.equal(
    (await request("auth/email/sync", { idToken: "invalid.header.signature" })).status,
    401,
  );
  assert.equal(
    (await request("auth/email/sync", { idToken: "invalid.header.signature" }, buyer.token)).status,
    422,
  );
  assert.equal((await request("auth/me", undefined, buyer.token)).status, 200);
  assert.equal((await request("auth/me", undefined, buyer.token)).data.emailVerified, true);
  const history = (await request(`auctions/${auction.id}/bids?page=1&limit=1`)).data;
  assert.equal(history.pagination.total, 1);
  assert.match(history.items[0].bidder_label, /Người tham gia/);
  assert.equal(history.items[0].email, undefined);
  await request("watchlist", { auctionId: auction.id, saved: true }, buyer.token);
  assert.equal((await request("watchlist", undefined, buyer.token)).data.length, 1);
  assert.equal(
    (await request(`auctions/${auction.id}/cancel`, { reason: "Cancellation test" }, seller.token))
      .status,
    409,
  );
  const extra = (await request("auctions", input, seller.token)).data;
  extraAuctions.push(extra);
  await request(
    `admin/auctions/${extra.id}/review`,
    { status: "APPROVED", reason: "Approved for cancellation test" },
    admin.token,
  );
  await request(
    `auctions/${extra.id}/join`,
    { acceptRules: true, rulesVersion: "2026-12-04" },
    buyer.token,
  );
  assert.equal(
    (
      await request(
        `auctions/${extra.id}/cancel`,
        { reason: "Item no longer available" },
        seller.token,
      )
    ).status,
    200,
  );
  assert.equal((await request("wallet", undefined, buyer.token)).data.locked, "100000");
  assert.equal((await request("admin/reports/auctions", undefined, buyer.token)).status, 403);
  assert.equal((await request("admin/topups", undefined, buyer.token)).status, 403);
  const report = (
    await request(`admin/reports/auctions?categoryId=${category}`, undefined, admin.token)
  ).data;
  assert.equal(report.summary.total, 2);
  assert.equal(report.summary.held, "100000");
  assert.equal(report.summary.refunded, "100000");
  assert.equal(
    (
      await request(
        `admin/reports/auctions?categoryId=${category}&status=CANCELLED`,
        undefined,
        admin.token,
      )
    ).data.summary.total,
    1,
  );
  assert.equal(
    (
      await request(
        `admin/reports/auctions?categoryId=${category}&search=absent`,
        undefined,
        admin.token,
      )
    ).data.summary.total,
    0,
  );
  assert.equal(
    (await request("admin/reports/auctions?from=2026-02-30", undefined, admin.token)).status,
    422,
  );
  assert.equal(
    (await request("admin/reports/auctions?from=2026-12-03&to=2026-01-01", undefined, admin.token))
      .status,
    422,
  );
  const csv = await fetch(`${base}/api/admin/reports/auctions.csv?categoryId=${category}`, {
    headers: { Authorization: "Bearer " + admin.token },
  });
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get("content-type"), /text\/csv/);
  assert.match(await csv.text(), /HTTP test product/);
  assert.equal((await request("admin/topups", undefined, admin.token)).status, 200);
  const notifications = (await request("notifications", undefined, buyer.token)).data;
  assert.ok(notifications.unread >= 4);
  await request("notifications/read", {}, buyer.token);
  assert.equal((await request("notifications", undefined, buyer.token)).data.unread, 0);
  const future = (
    await request(
      "auctions",
      {
        ...input,
        startTime: new Date(Date.now() + 3600000).toISOString(),
        endTime: new Date(Date.now() + 7200000).toISOString(),
      },
      seller.token,
    )
  ).data;
  extraAuctions.push(future);
  await request(
    `admin/auctions/${future.id}/review`,
    { status: "APPROVED", reason: "Scheduled registration test" },
    admin.token,
  );
  const edited = await fetch(`${base}/api/auctions/${future.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + seller.token },
    body: JSON.stringify({ endTime: new Date(Date.now() + 9000000).toISOString() }),
  });
  assert.equal(edited.status, 200);
  assert.equal((await edited.json()).data.approvalStatus, "PENDING");
  assert.equal((await request(`auctions/${future.id}`)).status, 404);
  await request(
    `admin/auctions/${future.id}/review`,
    { status: "APPROVED", reason: "Reviewed changed schedule" },
    admin.token,
  );
  assert.equal((await request(`auctions/${future.id}/join`, {}, buyer.token)).status, 422);
  const registration = await request(
    `auctions/${future.id}/join`,
    { acceptRules: true, rulesVersion: "2026-12-04" },
    buyer.token,
  );
  assert.equal(registration.status, 200);
  assert.equal(registration.data.rules_version, "2026-12-04");
  assert.ok(registration.data.rules_accepted_at);
  assert.equal(
    (
      await request(
        `auctions/${future.id}/bids`,
        { amount: "1000000", requestKey: randomUUID() },
        buyer.token,
      )
    ).status,
    409,
  );
  const mutation = await fetch(`${base}/api/auctions/${future.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + seller.token },
    body: JSON.stringify({ endTime: new Date(Date.now() + 10800000).toISOString() }),
  });
  assert.equal(mutation.status, 409);
  await pool.query(
    "UPDATE auctions SET start_time=now()-interval '2 minutes',end_time=now()-interval '1 minute' WHERE id=$1",
    [future.id],
  );
  const result = (await request(`auctions/${future.id}/result`)).data;
  assert.equal(result.outcome, "NO_BIDS");
  assert.equal(result.winnerLabel, null);
  assert.equal(result.participantCount, 1);
  assert.equal(
    (await request(`auctions/${future.id}`, undefined, buyer.token)).data.participation.status,
    "REFUNDED",
  );
  await request("auth/logout", {}, buyer.token);
  assert.equal((await request("wallet", undefined, buyer.token)).status, 401);
});

test("CSV quotes cells and neutralizes spreadsheet formulas", () => {
  const csv = reportCsv([
    {
      id: "test",
      name: '=HYPERLINK("bad")',
      seller: "@bad",
      end_time: new Date(),
      current_price: "1000",
    },
  ]);
  assert.ok(csv.includes('"\'=HYPERLINK(""bad"")"'));
  assert.ok(csv.includes('"\'@bad"'));
});
