/** Kiểm thử các luồng sửa/duyệt lại, phân trang, giao nhận riêng tư, nhắc lịch và chống thử đăng nhập. */
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { EventEmitter } from "node:events";
import app from "../src/app.js";
import { pool, one } from "../src/config/database.js";
import prisma from "../src/config/prisma.js";
import { session } from "../src/services/auth.service.js";
import { insertCatalogAuction } from "../src/repositories/catalog.repository.js";
import { joinAuction } from "../src/repositories/deposit.repository.js";
import { bid } from "../src/repositories/realtime-bid.repository.js";
import { settle } from "../src/repositories/auction-settlement.repository.js";
import { payOrder } from "../src/repositories/order-payment.repository.js";
import { confirmedPayment } from "./helpers/payment-email.mjs";
import { sendAuctionReminders } from "../src/repositories/reminder.repository.js";
import { authAttemptLimits } from "../src/middleware/auth-attempt-limits.js";

if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL).hostname))
  throw new Error("Feature tests require local PostgreSQL.");
const tag = randomUUID(),
  category = randomUUID(),
  users = [],
  lots = [];
const seller = { id: randomUUID(), verified: true },
  buyer = { id: randomUUID(), verified: true },
  other = { id: randomUUID(), verified: true },
  admin = { id: randomUUID(), role: "ADMIN" };
let server,
  base,
  tokens = {};
const future = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();
const consent = { acceptRules: true, rulesVersion: "2026-12-04" };
function input(name, extra = {}) {
  return {
    categoryId: category,
    name: `Feature ${tag} ${name}`,
    condition: "Good",
    description: "Chi tiết thử nghiệm",
    story: "",
    shippingInfo: "",
    specifications: {},
    images: ["https://example.com/one.jpg"],
    location: { label: "HCM test", latitude: 10.77, longitude: 106.69 },
    startingPrice: "100000",
    customIncrement: "10000",
    depositAmount: "10000",
    startTime: future(30),
    endTime: future(60),
    ...extra,
  };
}
async function listing(name, extra = {}) {
  const body = input(name, extra),
    a = await insertCatalogAuction(seller.id, body);
  lots.push(a);
  return { a, body };
}
async function request(path, body, user = seller, method) {
  const response = await fetch(base + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      Authorization: `Bearer ${tokens[user.id]}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: response.status, headers: response.headers, ...(await response.json()) };
}
test.before(async () => {
  for (const user of [seller, buyer, other, admin]) {
    users.push(user.id);
    await pool.query(
      "INSERT INTO users(id,email,full_name,verified,email_verified_at,role,updated_at) VALUES($1,$2,$3,true,now(),$4,now())",
      [user.id, `${user.id}@test.invalid`, `Feature ${tag} ${user.id}`, user.role || "USER"],
    );
    await pool.query("INSERT INTO wallets(user_id,balance) VALUES($1,10000000)", [user.id]);
    tokens[user.id] = await session(user.id);
  }
  await pool.query(
    "INSERT INTO categories(id,name,slug,updated_at) VALUES($1,'Feature test',$2,now())",
    [category, tag],
  );
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}/api/`;
});
test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  const ids = lots.map((a) => a.id),
    products = lots.map((a) => a.product_id);
  await pool.query(
    "DELETE FROM payment_events WHERE payment_id IN (SELECT p.id FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.auction_id=ANY($1::uuid[]))",
    [ids],
  );
  await pool.query(
    "DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE auction_id=ANY($1::uuid[]))",
    [ids],
  );
  for (const table of [
    "wallet_transactions",
    "orders",
    "deposits",
    "bids",
    "watchlists",
    "auction_moderation_reviews",
    "auction_status_histories",
  ])
    await pool.query(`DELETE FROM ${table} WHERE auction_id=ANY($1::uuid[])`, [ids]);
  await pool.query("DELETE FROM auctions WHERE id=ANY($1::uuid[])", [ids]);
  await pool.query("DELETE FROM product_images WHERE product_id=ANY($1::uuid[])", [products]);
  await pool.query("DELETE FROM products WHERE id=ANY($1::uuid[])", [products]);
  await pool.query("DELETE FROM categories WHERE id=$1", [category]);
  for (const table of ["notifications", "refresh_tokens", "wallets"])
    await pool.query(`DELETE FROM ${table} WHERE user_id=ANY($1::uuid[])`, [users]);
  await pool.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [users]);
  await Promise.all([pool.end(), prisma.$disconnect()]);
});

test("seller edits a rejected listing atomically, resets approval and cannot edit after registration", async () => {
  const { a, body } = await listing("edit");
  await pool.query("INSERT INTO watchlists(user_id,auction_id) VALUES($1,$2)", [buyer.id, a.id]);
  await pool.query("UPDATE auctions SET approval_status='REJECTED' WHERE id=$1", [a.id]);
  const updated = {
    ...body,
    name: body.name + " updated",
    images: ["https://example.com/a.jpg", "https://example.com/b.jpg"],
    startingPrice: "200000",
    location: { label: "Hà Nội test", latitude: 21.03, longitude: 105.85 },
  };
  assert.equal((await request(`auctions/${a.id}/listing`, updated, other, "PATCH")).status, 403);
  const saved = await request(`auctions/${a.id}/listing`, updated, seller, "PATCH");
  assert.equal(saved.status, 200);
  assert.equal(saved.data.approval_status, "PENDING");
  assert.equal(saved.data.product_id, a.product_id);
  assert.equal(saved.data.current_price, "200000");
  const detail = (await request(`auctions/${a.id}`)).data;
  assert.equal(detail.name, updated.name);
  assert.equal(detail.images.length, 2);
  assert.equal(detail.location_label, "Hà Nội test");
  assert.equal(detail.editable, true);
  assert.equal((await request(`auctions/${a.id}`, undefined, buyer)).status, 404);
  assert.equal((await request(`products/${a.product_id}`, undefined, buyer)).status, 404);
  assert.equal(
    (await request("watchlist", undefined, buyer)).data.some((x) => x.id === a.id),
    false,
  );
  await pool.query("UPDATE auctions SET approval_status='APPROVED' WHERE id=$1", [a.id]);
  assert.equal(
    (await request("watchlist", undefined, buyer)).data.some((x) => x.id === a.id),
    true,
  );
  await joinAuction(a.id, buyer, consent);
  assert.equal((await request(`auctions/${a.id}/listing`, body, seller, "PATCH")).status, 409);
  assert.equal((await request(`auctions/${a.id}`)).data.name, updated.name);
});
test("expired unpublished listings can be rescheduled, opened approved listings remain immutable", async () => {
  const { a, body } = await listing("reschedule", { startTime: future(-60) });
  await pool.query("UPDATE auctions SET end_time=now()-interval '1 minute' WHERE id=$1", [a.id]);
  const updated = { ...body, startTime: future(10), endTime: future(40) };
  assert.equal((await request(`auctions/${a.id}/listing`, updated, seller, "PATCH")).status, 200);
  assert.equal(
    (
      await request(
        `auctions/${a.id}/listing`,
        { ...updated, depositAmount: "999999" },
        seller,
        "PATCH",
      )
    ).status,
    422,
  );
  await pool.query(
    "UPDATE auctions SET approval_status='APPROVED',start_time=now()-interval '1 minute' WHERE id=$1",
    [a.id],
  );
  assert.equal((await request(`auctions/${a.id}/listing`, updated, seller, "PATCH")).status, 409);
});
test("admin searches all users beyond 100 records and filters/paginates auctions at DB", async () => {
  const added = (
    await pool.query(
      `INSERT INTO users(id,email,full_name,verified,updated_at) SELECT gen_random_uuid(),$1||g||'@test.invalid',$1||g,g%2=0,now() FROM generate_series(1,110) g RETURNING id`,
      [tag],
    )
  ).rows;
  users.push(...added.map((u) => u.id));
  const result = await request(
    `admin/users?page=6&limit=20&search=${tag}&verified=ALL`,
    undefined,
    admin,
  );
  assert.equal(result.status, 200);
  assert.equal(result.data.pagination.total, 114);
  assert.equal(result.data.items.length, 14);
  const old = await request(
    `admin/users?page=1&search=${encodeURIComponent(seller.id + "@test.invalid")}`,
    undefined,
    admin,
  );
  assert.equal(old.data.items[0].id, seller.id);
  const verified = await request(
    `admin/users?page=1&search=${tag}&verified=UNVERIFIED`,
    undefined,
    admin,
  );
  assert.equal(verified.data.pagination.total, 55);
  const lotsPage = await request(
    `admin/auctions?page=1&limit=1&search=${tag}&approval=ALL&time=ELIGIBLE`,
    undefined,
    admin,
  );
  assert.equal(lotsPage.data.pagination.total, 2);
  assert.equal(lotsPage.data.items.length, 1);
  assert.equal((await request("admin/users?page=1", undefined, buyer)).status, 403);
});
test("delivery enforces payment, roles and order transitions, protects address and records once", async () => {
  const { a } = await listing("delivery", { startTime: future(-5) });
  await pool.query("UPDATE auctions SET approval_status='APPROVED' WHERE id=$1", [a.id]);
  await joinAuction(a.id, buyer, consent);
  await bid(a.id, buyer, "100000", randomUUID());
  await pool.query("UPDATE auctions SET end_time=now()-interval '1 second' WHERE id=$1", [a.id]);
  await settle(a.id);
  const order = await one(pool, "SELECT * FROM orders WHERE auction_id=$1", [a.id]);
  const path = `orders/${order.id}/delivery`;
  const address = {
    action: "ADDRESS",
    recipientName: "Người nhận test",
    recipientPhone: "0901234567",
    address: "Địa chỉ kiểm thử tại HCM",
  };
  assert.equal((await request(path, address, buyer)).status, 409);
  await payOrder(order.id, buyer, await confirmedPayment(order.id, buyer.id));
  assert.equal((await request(path, undefined, other)).status, 404);
  assert.equal((await request(path, address, seller)).status, 403);
  assert.equal((await request(path, { action: "RECEIVE" }, buyer)).status, 409);
  assert.equal(
    (await request(path, { ...address, recipientPhone: "--------" }, buyer)).status,
    422,
  );
  assert.equal((await request(path, address, buyer)).status, 200);
  assert.equal((await request(path, address, buyer)).status, 200);
  const balances = (
    await pool.query(
      "SELECT user_id,balance,locked FROM wallets WHERE user_id=ANY($1::uuid[]) ORDER BY user_id",
      [[seller.id, buyer.id]],
    )
  ).rows;
  const ship = { action: "SHIP", carrier: "Giao trực tiếp", trackingCode: "TEST-001" };
  assert.equal((await request(path, ship, buyer)).status, 403);
  const sent = await Promise.all([request(path, ship, seller), request(path, ship, seller)]);
  assert.ok(sent.every((x) => x.status === 200));
  assert.equal(
    (await request(path, { ...address, address: "Địa chỉ đã đổi sau khi gửi" }, buyer)).status,
    409,
  );
  const received = await Promise.all([
    request(path, { action: "RECEIVE" }, buyer),
    request(path, { action: "RECEIVE" }, buyer),
  ]);
  assert.ok(received.every((x) => x.status === 200));
  const detail = (await request(path, undefined, buyer)).data;
  assert.equal(detail.delivery_status, "DELIVERED");
  assert.equal(detail.status, "PAID");
  assert.equal(detail.events.length, 3);
  assert.equal(detail.recipient_phone, address.recipientPhone);
  const afterReceive = (
    await pool.query(
      "SELECT user_id,balance,locked FROM wallets WHERE user_id=ANY($1::uuid[]) ORDER BY user_id",
      [[seller.id, buyer.id]],
    )
  ).rows;
  for (const before of balances) {
    const after = afterReceive.find((w) => w.user_id === before.user_id);
    assert.equal(after.locked, before.locked);
    assert.equal(
      BigInt(after.balance),
      BigInt(before.balance) +
        (before.user_id === seller.id ? BigInt(order.seller_net_amount) : 0n),
    );
  }
  assert.equal(detail.funds_status, "RELEASED");
  assert.equal(
    (
      await one(
        pool,
        "SELECT count(*)::int AS n FROM wallet_transactions WHERE auction_id=$1 AND kind='SALE'",
        [a.id],
      )
    ).n,
    1,
  );
});
test("legacy paid orders marked RELEASED do not credit the seller again on receipt", async () => {
  const { a } = await listing("legacy released delivery");
  const id = randomUUID();
  await pool.query(
    "INSERT INTO orders(id,auction_id,buyer_id,seller_id,total_amount,status,funds_status,platform_fee_bps,funds_released_at,updated_at) VALUES($1,$2,$3,$4,100000,'PAID','RELEASED',0,now(),now())",
    [id, a.id, buyer.id, seller.id],
  );
  const before = await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [seller.id]);
  const path = `orders/${id}/delivery`;
  assert.equal(
    (
      await request(
        path,
        {
          action: "ADDRESS",
          recipientName: "Legacy test",
          recipientPhone: "0000000000",
          address: "Địa chỉ mô phỏng đơn cũ",
        },
        buyer,
      )
    ).status,
    200,
  );
  assert.equal(
    (await request(path, { action: "SHIP", carrier: "Demo", trackingCode: "LEGACY" }, seller))
      .status,
    200,
  );
  assert.equal((await request(path, { action: "RECEIVE" }, buyer)).status, 200);
  assert.deepEqual(
    await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [seller.id]),
    before,
  );
  assert.equal(
    (
      await one(
        pool,
        "SELECT count(*)::int AS n FROM wallet_transactions WHERE auction_id=$1 AND kind='SALE'",
        [a.id],
      )
    ).n,
    0,
  );
});

test("reminders deduplicate across workers, respect opt-out and use the current schedule", async () => {
  const { a } = await listing("reminder", { startTime: future(5), endTime: future(30) });
  await pool.query("UPDATE auctions SET approval_status='APPROVED' WHERE id=$1", [a.id]);
  await joinAuction(a.id, buyer, consent);
  for (const user of [seller, buyer, other])
    await pool.query("INSERT INTO watchlists(user_id,auction_id) VALUES($1,$2)", [user.id, a.id]);
  await pool.query("UPDATE users SET auction_reminders_enabled=false WHERE id=$1", [other.id]);
  await Promise.all([sendAuctionReminders(), sendAuctionReminders()]);
  const count = async (type) =>
    Number(
      (
        await one(
          pool,
          "SELECT count(*) AS n FROM notifications WHERE type=$1 AND data->>'auctionId'=$2",
          [type, a.id],
        )
      ).n,
    );
  assert.equal(await count("AUCTION_START_REMINDER"), 1);
  await pool.query(
    "UPDATE auctions SET start_time=now()-interval '1 minute',end_time=now()+interval '3 minutes' WHERE id=$1",
    [a.id],
  );
  await sendAuctionReminders();
  await sendAuctionReminders();
  assert.equal(await count("AUCTION_END_REMINDER"), 1);
  const profile = await request(
    "auth/profile",
    { fullName: "Reminder buyer", remindersEnabled: false },
    buyer,
  );
  assert.equal(profile.data.remindersEnabled, false);
  assert.equal((await request("auth/me", undefined, buyer)).data.remindersEnabled, false);
  await pool.query(
    "UPDATE auctions SET start_time=now()+interval '2 minutes',end_time=now()+interval '20 minutes' WHERE id=$1",
    [a.id],
  );
  await sendAuctionReminders();
  assert.equal(await count("AUCTION_START_REMINDER"), 1);
});
test("HTTP login throttles repeated invalid credentials and exposes a retry interval", async () => {
  const body = { email: `missing-${tag}@test.invalid`, password: "WrongPassword123!" };
  for (let i = 0; i < 5; i++) assert.equal((await request("auth/login", body, buyer)).status, 401);
  const denied = await request("auth/login", { ...body, email: body.email.toUpperCase() }, buyer);
  assert.equal(denied.status, 429);
  assert.ok(Number(denied.headers.get("Retry-After")) > 0);
  assert.ok(denied.retryAfterSeconds > 0);
});
test("auth limiter reserves concurrent slots, expires windows and caps registrations by IP", () => {
  let now = 1000000;
  const limiter = authAttemptLimits({ clock: () => now, windowMs: 1000 });
  const call = (path, email) => {
    const res = new EventEmitter();
    res.statusCode = 200;
    res.setHeader = () => {};
    res.status = (n) => {
      res.statusCode = n;
      return res;
    };
    res.json = () => res;
    let passed = false;
    limiter({ method: "POST", path, ip: "test-ip", body: { email } }, res, () => {
      passed = true;
    });
    return { res, passed };
  };
  for (let i = 0; i < 5; i++)
    assert.equal(call("/api/auth/login", "test@example.com").passed, true);
  assert.equal(call("/API/AUTH/LOGIN/", "TEST@example.com").res.statusCode, 429);
  now += 1001;
  assert.equal(call("/api/auth/login", "test@example.com").passed, true);
  for (let i = 0; i < 10; i++)
    assert.equal(call("/api/auth/register", `${i}@example.com`).passed, true);
  assert.equal(call("/api/auth/register", "next@example.com").res.statusCode, 429);
});
