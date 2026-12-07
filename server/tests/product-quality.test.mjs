/** Chất lượng độc lập với duyệt đăng: quyền admin, chống tự cấp tick, lọc DB và thu hồi khi sửa. */
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import app from "../src/app.js";
import { pool, one } from "../src/config/database.js";
import { session } from "../src/services/auth.service.js";
if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL).hostname))
  throw Error("Local test DB only");
const seller = randomUUID(),
  admin = randomUUID(),
  category = randomUUID(),
  tag = randomUUID(),
  lots = [];
let server, base, sellerToken, adminToken, normal, requested, pending;
const input = (name, qualityRequested) => ({
  categoryId: category,
  name: tag + " " + name,
  condition: "Good",
  description: "Quality verification test",
  qualityRequested,
  qualityVerified: true,
  images: [],
  specifications: {},
  location: { label: "HCM test", latitude: 10.77, longitude: 106.69 },
  startingPrice: "100000",
  customIncrement: "10000",
  depositAmount: "10000",
  startTime: new Date(Date.now() + 1800000).toISOString(),
  endTime: new Date(Date.now() + 7200000).toISOString(),
});
async function call(path, body, token, method) {
  const r = await fetch(base + path, {
    method: method || (body === undefined ? "GET" : "POST"),
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: r.status, ...(await r.json()) };
}
async function listing(name, quality) {
  const r = await call("auctions", input(name, quality), sellerToken);
  assert.equal(r.status, 201);
  lots.push(r.data);
  return r.data;
}
const approve = (id) =>
  call(
    `admin/auctions/${id}/review`,
    { status: "APPROVED", reason: "Test public listing approval" },
    adminToken,
  );
const quality = (id, verified = true, token = adminToken) =>
  call(
    `admin/auctions/${id}/quality`,
    { verified, reason: verified ? "Đã kiểm tra chất lượng" : "Thu hồi xác minh chất lượng" },
    token,
  );
test.before(async () => {
  for (const [id, role] of [
    [seller, "USER"],
    [admin, "ADMIN"],
  ])
    await pool.query(
      "INSERT INTO users(id,email,full_name,role,verified,email_verified_at,updated_at) VALUES($1,$2,'Quality test',$3,true,now(),now())",
      [id, id + "@test.invalid", role],
    );
  await pool.query(
    "INSERT INTO categories(id,name,slug,updated_at) VALUES($1,'Quality test',$2,now())",
    [category, category],
  );
  sellerToken = await session(seller);
  adminToken = await session(admin);
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}/api/`;
});
test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  for (const a of lots) {
    await pool.query("DELETE FROM auction_moderation_reviews WHERE auction_id=$1", [a.id]);
    await pool.query("DELETE FROM auctions WHERE id=$1", [a.id]);
    await pool.query("DELETE FROM products WHERE id=$1", [a.product_id]);
  }
  await pool.query("DELETE FROM categories WHERE id=$1", [category]);
  await pool.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [[seller, admin]]);
  await pool.end();
});
test("listing approval never grants quality; only admin can verify an explicitly requested, approved product", async () => {
  normal = await listing("ordinary", false);
  requested = await listing("requested", true);
  pending = await listing("pending", true);
  assert.equal((await quality(requested.id, true, sellerToken)).status, 403);
  assert.equal((await quality(pending.id)).status, 409);
  assert.equal((await approve(normal.id)).status, 200);
  assert.equal((await approve(requested.id)).status, 200);
  const before = (await call("auctions/" + requested.id)).data;
  assert.equal(before.quality_requested, true);
  assert.equal(before.quality_verified, false);
  assert.equal(before.approval_status, "APPROVED");
  assert.equal((await quality(normal.id)).status, 409);
  assert.equal((await quality(requested.id)).status, 200);
  const after = (await call("auctions/" + requested.id)).data;
  assert.equal(after.quality_verified, true);
  assert.equal(after.approval_status, "APPROVED");
  assert.equal(
    (
      await one(pool, "SELECT quality_reviewer_id FROM products WHERE id=$1", [
        requested.product_id,
      ])
    ).quality_reviewer_id,
    admin,
  );
});
test("quality-only filtering excludes ordinary and unpublished products, works with radius/search and rejects invalid boolean", async () => {
  const params = new URLSearchParams({
    category,
    qualityOnly: "true",
    search: tag,
    latitude: "10.77",
    longitude: "106.69",
    radiusKm: "10",
    limit: "1",
  });
  const filtered = await call("auctions?" + params);
  assert.equal(filtered.status, 200);
  assert.equal(filtered.data.pagination.total, 1);
  assert.equal(filtered.data.items[0].id, requested.id);
  params.set("qualityOnly", "false");
  assert.equal((await call("auctions?" + params)).data.pagination.total, 2);
  params.set("qualityOnly", "anything");
  assert.equal((await call("auctions?" + params)).status, 422);
  assert.equal((await call("auctions/" + normal.id)).data.quality_verified, false);
  const legacy = await call("products?qualityOnly=true&search=" + tag);
  assert.equal(legacy.status, 200);
  assert.equal(legacy.data.pagination.total, 1);
  assert.equal(legacy.data.items[0].id, requested.product_id);
  assert.equal(legacy.data.items[0].qualityVerified, true);
  assert.equal((await call("products?qualityOnly=anything")).status, 400);
});
test("seller editing clears quality even if a forged verified flag is sent; separate re-approval and revocation control the badge", async () => {
  const edit = await call(
    "auctions/" + requested.id + "/listing",
    input("edited", true),
    sellerToken,
    "PATCH",
  );
  assert.equal(edit.status, 200);
  const edited = (await call("auctions/" + requested.id, undefined, sellerToken)).data;
  assert.equal(edited.quality_requested, true);
  assert.equal(edited.quality_verified, false);
  assert.equal(edited.quality_reviewed_at, null);
  assert.equal(edited.approval_status, "PENDING");
  assert.equal((await quality(requested.id)).status, 409);
  assert.equal((await approve(requested.id)).status, 200);
  assert.equal((await quality(requested.id)).status, 200);
  assert.equal((await quality(requested.id, false)).status, 200);
  const last = (await call("auctions/" + requested.id)).data;
  assert.equal(last.quality_verified, false);
  assert.ok(last.quality_reviewed_at);
  assert.equal(last.approval_status, "APPROVED");
});
