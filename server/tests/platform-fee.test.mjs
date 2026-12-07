/** Phí người bán: tiền VND chính xác, nhận đồng thời không thu/cộng trùng, đơn cũ và sai quyền không bị thu. */
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool, one } from "../src/config/database.js";
import { updateDelivery } from "../src/repositories/delivery.repository.js";
import { auctionReport } from "../src/repositories/auction-report.repository.js";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL).hostname))
  throw Error("Local DB only");
const buyer = randomUUID(),
  seller = randomUUID(),
  category = randomUUID(),
  product = randomUUID(),
  auctions = [],
  tag = randomUUID();
async function order(total, extra = {}) {
  const auction = randomUUID();
  auctions.push(auction);
  await pool.query(
    "INSERT INTO auctions(id,product_id,starting_price,current_price,custom_increment,start_time,end_time,status,approval_status,winner_id,updated_at) VALUES($1,$2,$3,$3,1,now()-interval '2 hours',now()-interval '1 hour','ENDED','APPROVED',$4,now())",
    [auction, product, total, buyer],
  );
  return one(
    pool,
    "INSERT INTO orders(id,auction_id,buyer_id,seller_id,total_amount,status,funds_status,platform_fee_bps,delivery_status,updated_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,'PAID',$5,$6,$7,now()) RETURNING *",
    [
      auction,
      buyer,
      seller,
      total,
      extra.funds || "HELD",
      extra.rate ?? 500,
      extra.delivery || "SHIPPED",
    ],
  );
}
test.before(async () => {
  for (const id of [buyer, seller]) {
    await pool.query(
      "INSERT INTO users(id,email,full_name,verified,updated_at) VALUES($1,$2,'Fee test',true,now())",
      [id, id + "@test.invalid"],
    );
    await pool.query("INSERT INTO wallets(user_id) VALUES($1)", [id]);
  }
  await pool.query(
    "INSERT INTO categories(id,name,slug,updated_at) VALUES($1,'Fee test',$2,now())",
    [category, category],
  );
  await pool.query(
    "INSERT INTO products(id,seller_id,category_id,name,condition,updated_at) VALUES($1,$2,$3,$4,'Test',now())",
    [product, seller, category, tag],
  );
});
test.after(async () => {
  await pool.query("DELETE FROM orders WHERE auction_id=ANY($1::uuid[])", [auctions]);
  await pool.query("DELETE FROM wallet_transactions WHERE auction_id=ANY($1::uuid[])", [auctions]);
  await pool.query("DELETE FROM auctions WHERE id=ANY($1::uuid[])", [auctions]);
  await pool.query("DELETE FROM products WHERE id=$1", [product]);
  await pool.query("DELETE FROM categories WHERE id=$1", [category]);
  await pool.query("DELETE FROM wallets WHERE user_id=ANY($1::uuid[])", [[buyer, seller]]);
  await pool.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [[buyer, seller]]);
  await pool.end();
});
test("database computes a 5% seller fee with exact VND half-up rounding and immutable generated amounts", async () => {
  for (const amount of [
    "1",
    "9",
    "10",
    "11",
    "29",
    "30",
    "101",
    "99999",
    "500000",
    "999999999999999999",
  ]) {
    const o = await order(amount);
    const fee = (BigInt(amount) * 500n + 5000n) / 10000n;
    assert.equal(o.platform_fee_amount, fee.toString());
    assert.equal(o.seller_net_amount, (BigInt(amount) - fee).toString());
  }
  const o = await order("100000");
  await assert.rejects(
    pool.query("UPDATE orders SET platform_fee_amount=0 WHERE id=$1", [o.id]),
    (e) => e.code === "428C9",
  );
  await assert.rejects(
    pool.query("UPDATE orders SET platform_fee_bps=10001 WHERE id=$1", [o.id]),
    (e) => e.code === "23514",
  );
});
test("concurrent receipt releases 95% once, retains fee once and reports only collected fees", async () => {
  const o = await order("200001");
  const before = await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [seller]);
  await Promise.all(
    Array.from({ length: 10 }, () => updateDelivery(o.id, { id: buyer }, { action: "RECEIVE" })),
  );
  const after = await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [seller]);
  assert.equal(BigInt(after.balance) - BigInt(before.balance), 190001n);
  const fees = (await pool.query("SELECT * FROM platform_fees WHERE order_id=$1", [o.id])).rows;
  assert.equal(fees.length, 1);
  assert.equal(fees[0].amount, "10000");
  assert.equal(fees[0].rate_bps, 500);
  const sales = (
    await pool.query("SELECT * FROM wallet_transactions WHERE auction_id=$1 AND kind='SALE'", [
      o.auction_id,
    ])
  ).rows;
  assert.equal(sales.length, 1);
  assert.equal(sales[0].amount, "190001");
  assert.equal(
    (await one(pool, "SELECT funds_status FROM orders WHERE id=$1", [o.id])).funds_status,
    "RELEASED",
  );
  const report = await auctionReport({ search: tag, status: "ALL", page: 1, limit: 100 });
  assert.equal(report.summary.platform_fees, "10000");
  assert.equal(report.summary.seller_received, "190001");
});
test("seller cannot self-confirm, unshipped orders charge nothing and released legacy orders are not charged retroactively", async () => {
  const early = await order("500000", { delivery: "READY" });
  await assert.rejects(
    updateDelivery(early.id, { id: seller }, { action: "RECEIVE" }),
    (e) => e.status === 403,
  );
  await assert.rejects(
    updateDelivery(early.id, { id: buyer }, { action: "RECEIVE" }),
    (e) => e.status === 409,
  );
  assert.equal(
    (await one(pool, "SELECT count(*)::int AS n FROM platform_fees WHERE order_id=$1", [early.id]))
      .n,
    0,
  );
  const legacy = await order("500000", { funds: "RELEASED", rate: 0 });
  const before = await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [seller]);
  await updateDelivery(legacy.id, { id: buyer }, { action: "RECEIVE" });
  assert.deepEqual(
    await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [seller]),
    before,
  );
  assert.equal(
    (await one(pool, "SELECT count(*)::int AS n FROM platform_fees WHERE order_id=$1", [legacy.id]))
      .n,
    0,
  );
});
