/** Xác nhận từng đơn qua mã Firebase: thử bỏ qua, tráo đơn/user/số tiền, link cũ, hết hạn và trả đồng thời. */
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool, one } from "../src/config/database.js";
import { createOrderPaymentEmail } from "../src/services/order-payment-email.service.js";
import { createFirebasePaymentEmail } from "../src/services/firebase-payment-email.service.js";
import { payOrder } from "../src/repositories/order-payment.repository.js";
import { tokenHash } from "../src/utils/password.js";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL).hostname))
  throw Error("Local DB required");
const buyer = randomUUID(),
  seller = randomUUID(),
  category = randomUUID(),
  product = randomUUID(),
  orders = [];
const email = buyer + "@test.invalid",
  uid = "firebase-" + buyer;
let delivered = [],
  calls = 0;
const service = createOrderPaymentEmail({
  gateway: {
    async send(to, url) {
      assert.equal(to, email);
      delivered.push(new URL(url));
    },
    async confirm(to, code) {
      calls++;
      if (code !== "valid-email-code")
        throw Object.assign(Error("Invalid email code"), { status: 422 });
      return { uid, email: to, verified: true };
    },
  },
});
async function order() {
  const auction = randomUUID(),
    id = randomUUID();
  orders.push({ id, auction });
  await pool.query(
    `INSERT INTO auctions(id,product_id,starting_price,current_price,custom_increment,deposit_amount,start_time,end_time,status,approval_status,winner_id,updated_at) VALUES($1,$2,100000,110000,10000,10000,now()-interval '2 hours',now()-interval '1 hour','ENDED','APPROVED',$3,now())`,
    [auction, product, buyer],
  );
  await pool.query(
    `INSERT INTO deposits(auction_id,user_id,amount,status) VALUES($1,$2,10000,'HELD')`,
    [auction, buyer],
  );
  await pool.query(
    "UPDATE wallets SET balance=balance-10000,locked=locked+10000 WHERE user_id=$1",
    [buyer],
  );
  await pool.query(
    `INSERT INTO orders(id,auction_id,buyer_id,seller_id,total_amount,payment_deadline,updated_at) VALUES($1,$2,$3,$4,110000,now()+interval '1 day',now())`,
    [id, auction, buyer, seller],
  );
  return id;
}
async function cooldown() {
  await pool.query(
    "UPDATE order_payment_confirmations SET created_at=now()-interval '16 minutes' WHERE user_id=$1",
    [buyer],
  );
}
const token = () => delivered.at(-1).searchParams.get("token");
test.before(async () => {
  for (const id of [buyer, seller]) {
    await pool.query(
      "INSERT INTO users(id,email,full_name,verified,email_verified_at,updated_at) VALUES($1,$2,'Payment email test',true,now(),now())",
      [id, id + "@test.invalid"],
    );
    await pool.query("INSERT INTO wallets(user_id,balance) VALUES($1,10000000)", [id]);
  }
  await pool.query(
    "INSERT INTO auth_identities(id,user_id,provider,provider_user_id) VALUES($1,$2,$3,$4)",
    [randomUUID(), buyer, "firebase:" + (process.env.FIREBASE_PROJECT_ID || "do-an-dau-gia"), uid],
  );
  await pool.query(
    "INSERT INTO categories(id,name,slug,updated_at) VALUES($1,'Email test',$2,now())",
    [category, category],
  );
  await pool.query(
    "INSERT INTO products(id,seller_id,category_id,name,condition,updated_at) VALUES($1,$2,$3,'Email order','Test',now())",
    [product, seller, category],
  );
});
test.after(async () => {
  const ids = orders.map((o) => o.id),
    auctions = orders.map((o) => o.auction);
  await pool.query("DELETE FROM payments WHERE order_id=ANY($1::uuid[])", [ids]);
  await pool.query("DELETE FROM orders WHERE id=ANY($1::uuid[])", [ids]);
  for (const table of ["deposits", "wallet_transactions"])
    await pool.query(`DELETE FROM ${table} WHERE auction_id=ANY($1::uuid[])`, [auctions]);
  await pool.query("DELETE FROM auctions WHERE id=ANY($1::uuid[])", [auctions]);
  await pool.query("DELETE FROM products WHERE id=$1", [product]);
  await pool.query("DELETE FROM categories WHERE id=$1", [category]);
  await pool.query("DELETE FROM wallets WHERE user_id=ANY($1::uuid[])", [[buyer, seller]]);
  await pool.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [[buyer, seller]]);
  await pool.end();
});
test("each order requires an inbox-only ticket, Firebase confirmation, then one atomic wallet payment", async () => {
  const id = await order(),
    another = await order();
  await assert.rejects(payOrder(id, { id: buyer }), (e) => e.status === 403);
  const response = await service.send(id, buyer);
  const secret = token();
  assert.equal(response.token, undefined);
  assert.equal(response.continueUrl, undefined);
  assert.ok(response.expiresAt);
  const stored = await one(pool, "SELECT * FROM order_payment_confirmations WHERE order_id=$1", [
    id,
  ]);
  assert.equal(stored.token_hash, tokenHash(secret));
  assert.equal(JSON.stringify(stored).includes(secret), false);
  await assert.rejects(service.send(id, buyer), (e) => e.status === 429);
  await assert.rejects(service.details(id, seller, secret), (e) => e.status === 404);
  await assert.rejects(service.details(another, buyer, secret), (e) => e.status === 403);
  const before = await one(pool, "SELECT balance,locked FROM wallets WHERE user_id=$1", [buyer]);
  assert.equal((await service.details(id, buyer, secret)).emailVerified, false);
  await assert.rejects(payOrder(id, { id: buyer }, { token: secret }), (e) => e.status === 403);
  await assert.rejects(
    service.confirm(id, buyer, { token: secret, oobCode: "bad-code" }),
    (e) => e.status === 422,
  );
  const callBefore = calls;
  await service.confirm(id, buyer, { token: secret, oobCode: "valid-email-code" });
  await service.confirm(id, buyer, { token: secret, oobCode: "valid-email-code" });
  assert.equal(calls, callBefore + 1);
  assert.deepEqual(
    await one(pool, "SELECT balance,locked FROM wallets WHERE user_id=$1", [buyer]),
    before,
  );
  // Snapshot amount changes invalidate an already-confirmed ticket.
  await pool.query("UPDATE orders SET total_amount=120000 WHERE id=$1", [id]);
  await assert.rejects(payOrder(id, { id: buyer }, { token: secret }), (e) => e.status === 403);
  await pool.query("UPDATE orders SET total_amount=110000 WHERE id=$1", [id]);
  await Promise.all([
    payOrder(id, { id: buyer }, { token: secret }),
    payOrder(id, { id: buyer }, { token: secret }),
  ]);
  assert.equal(
    (await one(pool, "SELECT count(*)::int AS n FROM payments WHERE order_id=$1", [id])).n,
    1,
  );
  assert.ok(
    (
      await one(pool, "SELECT consumed_at FROM order_payment_confirmations WHERE id=$1", [
        stored.id,
      ])
    ).consumed_at,
  );
  await assert.rejects(
    payOrder(another, { id: buyer }, { token: secret }),
    (e) => e.status === 403,
  );
  const after = await one(pool, "SELECT balance,locked FROM wallets WHERE user_id=$1", [buyer]);
  assert.equal(BigInt(before.balance) - BigInt(after.balance), 100000n);
  assert.equal(BigInt(before.locked) - BigInt(after.locked), 10000n);
});
test("resend revokes old links, expired/unlinked/failed deliveries cannot authorize payment", async () => {
  await cooldown();
  const id = await order();
  await service.send(id, buyer);
  const old = token();
  await cooldown();
  await service.send(id, buyer);
  const current = token();
  await assert.rejects(
    service.confirm(id, buyer, { token: old, oobCode: "valid-email-code" }),
    (e) => e.status === 403,
  );
  const wrong = createOrderPaymentEmail({
    gateway: {
      async confirm() {
        return { uid: "other", email, verified: true };
      },
    },
  });
  await assert.rejects(
    wrong.confirm(id, buyer, { token: current, oobCode: "valid-email-code" }),
    (e) => e.status === 403,
  );
  await pool.query(
    "UPDATE order_payment_confirmations SET expires_at=now()-interval '1 second' WHERE token_hash=$1",
    [tokenHash(current)],
  );
  await assert.rejects(
    service.confirm(id, buyer, { token: current, oobCode: "valid-email-code" }),
    (e) => e.status === 403,
  );
  await cooldown();
  const failure = createOrderPaymentEmail({
    gateway: {
      async send() {
        throw Object.assign(Error("Delivery failed"), { status: 503 });
      },
    },
  });
  await assert.rejects(failure.send(id, buyer), (e) => e.status === 503);
  assert.equal(
    (
      await one(
        pool,
        "SELECT count(*)::int AS n FROM order_payment_confirmations WHERE order_id=$1 AND consumed_at IS NULL AND expires_at>now()",
        [id],
      )
    ).n,
    0,
  );
});
test("Firebase gateway sends EMAIL_SIGNIN and consumes the code server-side; generic ID tokens are not an API input", async () => {
  const requests = [];
  const gateway = createFirebasePaymentEmail({
    fetcher: async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) });
      return {
        ok: true,
        json: async () =>
          url.includes("signInWithEmailLink")
            ? { idToken: "signed-token", localId: uid }
            : { email },
      };
    },
    verifyToken: async (token) => {
      assert.equal(token, "signed-token");
      return { uid, email, verified: true };
    },
  });
  await gateway.send(email, "https://example.com/payment-confirmation?token=secret");
  await gateway.confirm(email, "valid-email-code");
  assert.equal(requests[0].body.requestType, "EMAIL_SIGNIN");
  assert.equal(requests[0].body.canHandleCodeInApp, true);
  assert.equal(requests[1].body.oobCode, "valid-email-code");
  const denied = createFirebasePaymentEmail({
    fetcher: async () => ({
      ok: false,
      json: async () => ({ error: { message: "OPERATION_NOT_ALLOWED" } }),
    }),
  });
  await assert.rejects(denied.send(email, "https://example.com"), (e) => e.status === 503);
});
