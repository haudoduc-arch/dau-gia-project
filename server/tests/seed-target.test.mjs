/** Kiểm tra seed không ghi nhầm lên DB online khi thiếu cờ cho phép môi trường demo. */
import test from "node:test";
import assert from "node:assert/strict";
import { assertSeedTarget, isLocalSeedTarget } from "../scripts/seed-target.mjs";

test("seed accepts local DB and rejects remote DB unless Render demo is explicitly enabled", () => {
  for (const host of ["localhost", "127.0.0.1", "[::1]"])
    assert.doesNotThrow(() =>
      assertSeedTarget({ DATABASE_URL: `postgresql://auction:password@${host}:5432/auction` }),
    );
  const remote = { DATABASE_URL: "postgresql://auction:password@db.example.com/auction" };
  assert.throws(() => assertSeedTarget({}), /DATABASE_URL/);
  assert.throws(() => assertSeedTarget(remote), /ALLOW_REMOTE_DEMO_SEED/);
  assert.throws(() => assertSeedTarget({ ...remote, RENDER: "true" }), /ALLOW_REMOTE_DEMO_SEED/);
  assert.throws(
    () => assertSeedTarget({ ...remote, ALLOW_REMOTE_DEMO_SEED: "true" }),
    /ALLOW_REMOTE_DEMO_SEED/,
  );
  assert.doesNotThrow(() =>
    assertSeedTarget({ ...remote, RENDER: "true", ALLOW_REMOTE_DEMO_SEED: "true" }),
  );
});

test("Docker local allows only the explicit db service and cannot authorize arbitrary remote hosts", () => {
  const database = "postgresql://auction:auction_local@db:5432/auction?schema=public";
  assert.equal(isLocalSeedTarget({ DATABASE_URL: database }), false);
  assert.doesNotThrow(() =>
    assertSeedTarget({ DATABASE_URL: database, LOCAL_DOCKER_SETUP: "true" }),
  );
  for (const url of [
    database.replace("@db:", "@db.example.com:"),
    database.replace("/auction?", "/other?"),
    database.replace("auction_local@", "auction_local@db.evil/"),
    database.replace(":5432/", ":6543/"),
  ])
    assert.throws(() => assertSeedTarget({ DATABASE_URL: url, LOCAL_DOCKER_SETUP: "true" }));
  assert.equal(
    isLocalSeedTarget({ DATABASE_URL: database, LOCAL_DOCKER_SETUP: "true", RENDER: "true" }),
    false,
  );
});
