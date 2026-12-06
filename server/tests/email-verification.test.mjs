/** Kiểm token Firebase bằng khóa test và PostgreSQL local; không gửi email hay gọi project thật. */
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from "jose";
import { pool, one } from "../src/config/database.js";
import { hashPassword } from "../src/utils/password.js";
import {
  createFirebaseTokenVerifier,
  firebaseConfiguration,
} from "../src/services/firebase-token.service.js";
import {
  createEmailSynchronizer,
  prepareEmailVerification,
} from "../src/services/email-verification.service.js";

if (!["localhost", "127.0.0.1", "::1"].includes(new URL(process.env.DATABASE_URL).hostname))
  throw Error("Email tests chỉ chạy trên DB local.");
const projectId = firebaseConfiguration().projectId;
const ids = [randomUUID(), randomUUID()];
const password = "VerificationTest123!";
let pair, verify, synchronize;
const email = ids[0] + "@test.invalid";
const uid = randomUUID();

async function token(claims = {}) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email, email_verified: false, auth_time: now, ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .setSubject(claims.sub || uid)
    .setIssuer(claims.iss || `https://securetoken.google.com/${projectId}`)
    .setAudience(claims.aud || projectId)
    .setIssuedAt(claims.iat ?? now)
    .setExpirationTime(claims.exp ?? now + 3600)
    .sign(pair.privateKey);
}
test.before(async () => {
  pair = await generateKeyPair("RS256");
  const key = await exportJWK(pair.publicKey);
  key.kid = "test";
  verify = createFirebaseTokenVerifier({ projectId, keys: createLocalJWKSet({ keys: [key] }) });
  synchronize = createEmailSynchronizer({ verifyToken: verify });
  for (const id of ids)
    await pool.query(
      "INSERT INTO users(id,email,full_name,password_hash,verified,updated_at) VALUES($1,$2,'Email test',$3,false,now())",
      [id, id + "@test.invalid", hashPassword(password)],
    );
});
test.after(async () => {
  await pool.query("DELETE FROM notifications WHERE user_id=ANY($1::uuid[])", [ids]);
  await pool.query("DELETE FROM auth_identities WHERE user_id=ANY($1::uuid[])", [ids]);
  await pool.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [ids]);
  await pool.end();
});

test("Firebase kiểm chữ ký, issuer, audience, hạn, thời điểm và thông tin email", async () => {
  assert.deepEqual(await verify(await token()), { uid, email, verified: false });
  assert.equal((await verify(await token({ email_verified: true }))).verified, true);
  for (const claims of [
    { aud: "wrong-project" },
    { iss: "https://evil.invalid" },
    { exp: 1 },
    { iat: Math.floor(Date.now() / 1000) + 600 },
    { auth_time: Math.floor(Date.now() / 1000) + 600 },
    { email: "not-an-email" },
    { email_verified: "true" },
  ])
    await assert.rejects(verify(await token(claims)), (e) => e.status === 422);
  const signed = await token();
  const parts = signed.split(".");
  parts[2] = (parts[2][0] === "a" ? "b" : "a") + parts[2].slice(1);
  await assert.rejects(verify(parts.join(".")), (e) => e.status === 422);
});

test("Liên kết cần mật khẩu; token chưa xác thực không nâng quyền, token thật chỉ ghi email một lần", async () => {
  const unverified = await token();
  await assert.rejects(synchronize(ids[0], { idToken: unverified }), (e) => e.status === 403);
  await assert.rejects(
    synchronize(ids[0], { idToken: unverified, currentPassword: "WrongPassword123!" }),
    (e) => e.status === 403,
  );
  const linked = await synchronize(ids[0], { idToken: unverified, currentPassword: password });
  assert.equal(linked.emailVerified, false);
  assert.equal(linked.verified, false);
  const verified = await token({ email_verified: true });
  const first = await synchronize(ids[0], { idToken: verified });
  const again = await synchronize(ids[0], { idToken: verified });
  assert.equal(first.emailVerified, true);
  assert.equal(first.verified, false);
  assert.equal(
    new Date(first.emailVerifiedAt).getTime(),
    new Date(again.emailVerifiedAt).getTime(),
  );
  assert.equal(
    (
      await one(
        pool,
        "SELECT count(*)::int AS n FROM notifications WHERE user_id=$1 AND type='EMAIL_VERIFIED'",
        [ids[0]],
      )
    ).n,
    1,
  );
  await assert.rejects(
    synchronize(ids[1], { idToken: verified, currentPassword: password }),
    (e) => e.status === 403,
  );
  await assert.rejects(
    synchronize(ids[0], {
      idToken: await token({ sub: randomUUID(), email_verified: true }),
      currentPassword: password,
    }),
    (e) => e.status === 409,
  );
});

test("Chuẩn bị gửi kiểm mật khẩu và giới hạn 60 giây, không đánh dấu thư đã gửi hoặc email đã xác thực", async () => {
  await assert.rejects(
    prepareEmailVerification(ids[1], "WrongPassword123!"),
    (e) => e.status === 403,
  );
  const prepared = await prepareEmailVerification(ids[1], password);
  assert.equal(prepared.email, ids[1] + "@test.invalid");
  assert.equal(prepared.retryAfterSeconds, 60);
  await assert.rejects(prepareEmailVerification(ids[1], password), (e) => e.status === 429);
  const user = await one(pool, "SELECT email_verified_at,verified FROM users WHERE id=$1", [
    ids[1],
  ]);
  assert.equal(user.email_verified_at, null);
  assert.equal(user.verified, false);
});
