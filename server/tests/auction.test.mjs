/**
 * Kiểm thử nghiệp vụ/API với dữ liệu riêng; xem từng tên test để biết điều kiện đang được xác
 * minh.
 */
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool, one } from "../lib/db.js";
import { joinAuction, bid, settle, payOrder, tick } from "../lib/auction.js";
import { confirmedPayment } from "./helpers/payment-email.mjs";
import { updateDelivery } from "../src/repositories/delivery.repository.js";

const local = ["localhost", "127.0.0.1", "::1"].includes(
  new URL(process.env.DATABASE_URL).hostname,
);
if (!local) throw new Error("Tests chỉ chạy trên PostgreSQL local.");
const ids = {
  seller: randomUUID(),
  buyer: randomUUID(),
  other: randomUUID(),
  category: randomUUID(),
  product: randomUUID(),
  auction: randomUUID(),
};
const users = [ids.seller, ids.buyer, ids.other];
const consent = { acceptRules: true, rulesVersion: "2026-12-04" };
const buyer = { id: ids.buyer, verified: true };
const other = { id: ids.other, verified: true };
test.before(async () => {
  for (const id of users) {
    await pool.query(
      `INSERT INTO users(id,email,full_name,verified,updated_at) VALUES($1,$2,'Integration test',true,now())`,
      [id, `${id}@test.invalid`],
    );
    await pool.query("INSERT INTO wallets(user_id,balance) VALUES($1,10000000)", [id]);
  }
  await pool.query("INSERT INTO categories(id,name,slug,updated_at) VALUES($1,'Test',$2,now())", [
    ids.category,
    ids.category,
  ]);
  await pool.query(
    "INSERT INTO products(id,seller_id,category_id,name,condition,updated_at) VALUES($1,$2,$3,'Test','Good',now())",
    [ids.product, ids.seller, ids.category],
  );
  await pool.query(
    `INSERT INTO auctions(id,product_id,starting_price,current_price,custom_increment,deposit_amount,start_time,end_time,approval_status,updated_at) VALUES($1,$2,1000000,1000000,50000,100000,now()-interval '1 minute',now()+interval '1 hour','APPROVED',now())`,
    [ids.auction, ids.product],
  );
});
test.after(async () => {
  await pool.query(
    "DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE auction_id=$1)",
    [ids.auction],
  );
  for (const table of [
    "orders",
    "bids",
    "deposits",
    "wallet_transactions",
    "auction_status_histories",
  ])
    await pool.query(`DELETE FROM ${table} WHERE auction_id=$1`, [ids.auction]);
  await pool.query("DELETE FROM auctions WHERE id=$1", [ids.auction]);
  await pool.query("DELETE FROM products WHERE id=$1", [ids.product]);
  await pool.query("DELETE FROM categories WHERE id=$1", [ids.category]);
  await pool.query("DELETE FROM wallets WHERE user_id=ANY($1::uuid[])", [users]);
  await pool.query("DELETE FROM notifications WHERE user_id=ANY($1::uuid[])", [users]);
  await pool.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [users]);
  await pool.end();
});
test("deposit eligibility, exact step, concurrent equal bids and retry safety", async () => {
  await assert.rejects(joinAuction(ids.auction, buyer), (e) => e.status === 422);
  await assert.rejects(
    joinAuction(ids.auction, { id: ids.seller, verified: true }, consent),
    (e) => e.status === 403,
  );
  await assert.rejects(
    joinAuction(ids.auction, { ...buyer, verified: false }, consent),
    (e) => e.status === 403,
  );
  await assert.rejects(bid(ids.auction, buyer, "1000000", randomUUID()), (e) => e.status === 403);
  await pool.query("UPDATE auctions SET start_time=now()+interval '1 minute' WHERE id=$1", [
    ids.auction,
  ]);
  const early = await joinAuction(ids.auction, buyer, consent);
  assert.equal(early.rules_version, consent.rulesVersion);
  assert.ok(early.rules_accepted_at);
  await assert.rejects(bid(ids.auction, buyer, "1000000", randomUUID()), (e) => e.status === 409);
  await pool.query("UPDATE auctions SET start_time=now()-interval '1 minute' WHERE id=$1", [
    ids.auction,
  ]);
  await Promise.all([
    joinAuction(ids.auction, buyer, consent),
    joinAuction(ids.auction, buyer, consent),
    joinAuction(ids.auction, other, consent),
  ]);
  assert.equal(
    (await one(pool, "SELECT locked FROM wallets WHERE user_id=$1", [buyer.id])).locked,
    "100000",
  );
  await assert.rejects(bid(ids.auction, buyer, "1000001", randomUUID()), (e) => e.status === 409);
  const attempts = await Promise.allSettled(
    Array.from({ length: 40 }, (_, i) =>
      bid(ids.auction, i % 2 ? buyer : other, "1000000", randomUUID()),
    ),
  );
  assert.equal(attempts.filter((r) => r.status === "fulfilled").length, 1);
  const key = randomUUID();
  const accepted = await bid(ids.auction, buyer, "1050000", key);
  const retried = await bid(ids.auction, buyer, "1050000", key);
  assert.equal(accepted.id, retried.id);
  await assert.rejects(bid(ids.auction, buyer, "1100000", key), (e) => e.status === 409);
});
test("settlement refunds losers exactly once and payment applies winner deposit once", async () => {
  await pool.query(
    "UPDATE auctions SET end_time=now()-interval '1 second',start_time=now()-interval '1 hour' WHERE id=$1",
    [ids.auction],
  );
  await assert.rejects(bid(ids.auction, other, "1100000", randomUUID()), (e) => e.status === 409);
  await Promise.all([settle(ids.auction), settle(ids.auction)]);
  const loser = await one(pool, "SELECT * FROM wallets WHERE user_id=$1", [other.id]);
  assert.equal(loser.balance, "10000000");
  assert.equal(loser.locked, "0");
  const order = await one(pool, "SELECT * FROM orders WHERE auction_id=$1", [ids.auction]);
  const email = await confirmedPayment(order.id, buyer.id);
  await Promise.all([payOrder(order.id, buyer, email), payOrder(order.id, buyer, email)]);
  const wallet = await one(pool, "SELECT * FROM wallets WHERE user_id=$1", [buyer.id]);
  assert.equal(wallet.balance, "8950000");
  assert.equal(wallet.locked, "0");
  assert.equal(
    (await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [ids.seller])).balance,
    "10000000",
  );
  assert.equal(
    (await one(pool, "SELECT funds_status FROM orders WHERE id=$1", [order.id])).funds_status,
    "HELD",
  );
  await updateDelivery(order.id, buyer, {
    action: "ADDRESS",
    recipientName: "Test buyer",
    recipientPhone: "0000000000",
    address: "Địa chỉ kiểm thử mô phỏng",
  });
  await updateDelivery(
    order.id,
    { id: ids.seller },
    { action: "SHIP", carrier: "Test", trackingCode: "TEST" },
  );
  await Promise.all([
    updateDelivery(order.id, buyer, { action: "RECEIVE" }),
    updateDelivery(order.id, buyer, { action: "RECEIVE" }),
  ]);
  assert.equal(
    (await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [ids.seller])).balance,
    "11050000",
  );
  assert.equal(
    (await one(pool, "SELECT count(*)::int AS n FROM payments WHERE order_id=$1", [order.id])).n,
    1,
  );
});
test("expired unpaid order forfeits held deposit only once", async () => {
  // Reuse this test fixture to exercise expiry independently of prior paid result.
  await pool.query(
    "UPDATE orders SET status='PENDING_PAYMENT',funds_status='NOT_PAID',funds_held_at=NULL,funds_released_at=NULL,payment_deadline=now()-interval '1 second' WHERE auction_id=$1",
    [ids.auction],
  );
  await pool.query("UPDATE deposits SET status='HELD' WHERE auction_id=$1 AND user_id=$2", [
    ids.auction,
    buyer.id,
  ]);
  await pool.query(
    "UPDATE wallets SET balance=balance-100000,locked=locked+100000 WHERE user_id=$1",
    [buyer.id],
  );
  const before = await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [ids.seller]);
  await tick();
  await tick();
  assert.equal(
    (await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [ids.seller])).balance,
    (BigInt(before.balance) + 100000n).toString(),
  );
  assert.equal(
    (await one(pool, "SELECT status FROM orders WHERE auction_id=$1", [ids.auction])).status,
    "EXPIRED",
  );
});
test("40 simultaneous bids in the final second and rejection after deadline", async () => {
  await pool.query(
    "UPDATE auctions SET status='ACTIVE',end_time=clock_timestamp()+interval '1 second' WHERE id=$1",
    [ids.auction],
  );
  await pool.query("UPDATE deposits SET status='HELD' WHERE auction_id=$1 AND user_id=$2", [
    ids.auction,
    buyer.id,
  ]);
  const results = await Promise.allSettled(
    Array.from({ length: 40 }, () => bid(ids.auction, buyer, "1100000", randomUUID())),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  await new Promise((resolve) => setTimeout(resolve, 1100));
  await assert.rejects(bid(ids.auction, buyer, "1150000", randomUUID()), (e) => e.status === 409);
});
