/** Khôi phục mật khẩu dùng Google gateway giả và DB local; không gửi thư hoặc sửa Firebase thật. */
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool, one } from "../src/config/database.js";
import { hashPassword, verifyPassword } from "../src/utils/password.js";
import { createPasswordRecovery } from "../src/services/password-recovery.service.js";
import { createFirebaseRecoveryGateway } from "../src/services/firebase-recovery.service.js";
import { requireEmailForAction } from "../src/middleware/email-action-policy.js";
import { firebaseConfiguration } from "../src/services/firebase-token.service.js";
import { fail } from "../src/utils/domain-error.js";

if (!["localhost", "127.0.0.1", "::1"].includes(new URL(process.env.DATABASE_URL).hostname))
  throw Error("Local DB only");
const id = randomUUID(),
  email = id + "@test.invalid",
  uid = randomUUID(),
  password = "OldPassword123!";
const codes = new Map();
let sent = 0;
const service = createPasswordRecovery({
  gateway: {
    async send() {
      sent++;
    },
    async inspect(code) {
      if (!codes.has(code)) fail(422, "Link expired");
      return email;
    },
    async confirm(code) {
      if (!codes.has(code)) fail(422, "Link consumed");
      const identity = codes.get(code);
      codes.delete(code);
      return identity;
    },
  },
});
test.before(async () => {
  await pool.query(
    "INSERT INTO users(id,email,password_hash,full_name,verified,updated_at) VALUES($1,$2,$3,'Recovery fixture',false,now())",
    [id, email, hashPassword(password)],
  );
  await pool.query("INSERT INTO wallets(user_id,balance) VALUES($1,123456)", [id]);
  await pool.query(
    "INSERT INTO refresh_tokens(id,user_id,token_hash,expires_at) VALUES(gen_random_uuid(),$1,$2,now()+interval '1 day')",
    [id, randomUUID()],
  );
});
test.after(async () => {
  for (const table of ["auth_identities", "notifications", "refresh_tokens", "wallets"])
    await pool.query(`DELETE FROM ${table} WHERE user_id=$1`, [id]);
  await pool.query("DELETE FROM users WHERE id=$1", [id]);
  await pool.end();
});
test("Forgot trả cùng kết quả cho email có/không tồn tại, gửi lại trong 60 giây không gửi thêm", async () => {
  const known = await service.forgot(email),
    unknown = await service.forgot(randomUUID() + "@test.invalid");
  assert.deepEqual(known, unknown);
  await service.forgot(email);
  assert.equal(sent, 1);
});
test("Mã email đổi cả mật khẩu BE, gắn UID, xác thực email, thu hồi mọi phiên mà không nâng admin verified hoặc đổi ví", async () => {
  codes.set("valid-password-reset-code", { uid, email, verified: false });
  const result = await service.reset({
    oobCode: "valid-password-reset-code",
    newPassword: "NewPassword123!",
  });
  assert.equal(result.userId, id);
  const user = await one(pool, "SELECT * FROM users WHERE id=$1", [id]);
  assert.equal(verifyPassword("NewPassword123!", user.password_hash), true);
  assert.equal(verifyPassword(password, user.password_hash), false);
  assert.ok(user.email_verified_at);
  assert.equal(user.verified, false);
  assert.equal(user.role, "USER");
  assert.equal(
    (await one(pool, "SELECT balance FROM wallets WHERE user_id=$1", [id])).balance,
    "123456",
  );
  assert.equal(
    (
      await one(
        pool,
        "SELECT count(*)::int AS n FROM refresh_tokens WHERE user_id=$1 AND revoked_at IS NULL",
        [id],
      )
    ).n,
    0,
  );
  assert.equal(
    (
      await one(
        pool,
        "SELECT provider_user_id FROM auth_identities WHERE user_id=$1 AND provider=$2",
        [id, "firebase:" + firebaseConfiguration().projectId],
      )
    ).provider_user_id,
    uid,
  );
  await assert.rejects(
    service.reset({ oobCode: "valid-password-reset-code", newPassword: "AnotherPassword123!" }),
    (e) => e.status === 422,
  );
});
test("Hai reset cùng mã chỉ một lần thành công; UID không khớp không ghi mật khẩu mới", async () => {
  codes.set("concurrent-reset-code", { uid, email, verified: true });
  const results = await Promise.allSettled(
    ["ConcurrentOne123!", "ConcurrentTwo123!"].map((newPassword) =>
      service.reset({ oobCode: "concurrent-reset-code", newPassword }),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const before = (await one(pool, "SELECT password_hash FROM users WHERE id=$1", [id]))
    .password_hash;
  codes.set("wrong-uid-reset-code", { uid: randomUUID(), email, verified: true });
  await assert.rejects(
    service.reset({ oobCode: "wrong-uid-reset-code", newPassword: "ShouldNotSave123!" }),
    (e) => e.status === 409,
  );
  assert.equal(
    (await one(pool, "SELECT password_hash FROM users WHERE id=$1", [id])).password_hash,
    before,
  );
});
test("Gateway dùng PASSWORD_RESET, chấp nhận EMAIL_EXISTS, tiêu thụ mã rồi kiểm token/UID", async () => {
  const calls = [];
  const gateway = createFirebaseRecoveryGateway({
    verifyToken: async () => ({ uid, email, verified: false }),
    fetcher: async (url, options) => {
      const body = JSON.parse(options.body);
      calls.push({ url, body });
      if (url.includes("signUp"))
        return { ok: false, json: async () => ({ error: { message: "EMAIL_EXISTS" } }) };
      return {
        ok: true,
        json: async () =>
          url.includes("signInWithPassword")
            ? { idToken: "signed-token", localId: uid }
            : { email, requestType: "PASSWORD_RESET" },
      };
    },
  });
  await gateway.send(email);
  assert.equal(calls[1].body.requestType, "PASSWORD_RESET");
  assert.equal(await gateway.inspect("opaque-one-use-code"), email);
  assert.equal(
    (await gateway.confirm("opaque-one-use-code", "StrongPassword123!", email)).uid,
    uid,
  );
  assert.equal(calls.find((c) => c.body.newPassword).body.oobCode, "opaque-one-use-code");
  const invalid = createFirebaseRecoveryGateway({
    fetcher: async () => ({
      ok: false,
      json: async () => ({ error: { message: "EXPIRED_OOB_CODE" } }),
    }),
  });
  await assert.rejects(invalid.inspect("expired"), (e) => e.status === 422);
});
test("Email gate chặn đăng/sửa sản phẩm và trả đơn bằng dữ liệu BE, không chặn cọc/bid hoặc callback", () => {
  for (const [method, route] of [
    ["POST", "products"],
    ["PATCH", "products/:productId"],
    ["POST", "auctions"],
    ["PATCH", "auctions/:auctionId/listing"],
    ["POST", "orders/:orderId/pay"],
  ]) {
    assert.throws(
      () => requireEmailForAction(method, route, { emailVerified: true, email_verified_at: null }),
      (e) => e.status === 403,
    );
    assert.doesNotThrow(() =>
      requireEmailForAction(method, route, { email_verified_at: new Date(), verified: true }),
    );
  }
  for (const [method, route] of [
    ["POST", "auctions/:auctionId/join"],
    ["POST", "auctions/:auctionId/bids"],
    ["POST", "auctions/:auctionId/cancel"],
    ["GET", "payments/vnpay/ipn"],
    ["GET", "payments/vnpay/return"],
  ])
    assert.doesNotThrow(() => requireEmailForAction(method, route, {}));
});
