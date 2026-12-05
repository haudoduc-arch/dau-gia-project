/** Kiểm thử lọc tọa độ tại DB và upload thật qua HTTP với Cloudinary giả lập, không dùng khóa thật. */
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { createServer } from "node:http";
import { pool } from "../src/config/database.js";
import app from "../src/app.js";
import { session } from "../src/services/auth.service.js";
import { listAuctions, insertCatalogAuction } from "../src/repositories/catalog.repository.js";
import { nearbyInput } from "../src/validators/location.validator.js";
import { validateImage, uploadConfiguration } from "../src/services/image-upload.service.js";
import { searchLocations, reverseLocation } from "../src/services/location.service.js";

if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(process.env.DATABASE_URL).hostname))
  throw new Error("Discovery tests require local DB.");
const seller = randomUUID(),
  category = randomUUID(),
  auctions = [],
  products = [];
let server, base, token;
const cloudKeys = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const originalCloud = Object.fromEntries(cloudKeys.map((key) => [key, process.env[key]]));
const originalGeoapify = process.env.GEOAPIFY_API_KEY;
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
  "base64",
);

test.before(async () => {
  delete process.env.GEOAPIFY_API_KEY;
  await pool.query(
    "INSERT INTO users(id,email,full_name,updated_at) VALUES($1,$2,'Discovery test',now())",
    [seller, `${seller}@test.invalid`],
  );
  await pool.query(
    "INSERT INTO categories(id,name,slug,updated_at) VALUES($1,'Discovery',$2,now())",
    [category, category],
  );
  token = await session(seller);
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}/api/`;
});
test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await pool.query("DELETE FROM auctions WHERE id=ANY($1::uuid[])", [auctions]);
  await pool.query("DELETE FROM products WHERE id=ANY($1::uuid[])", [products]);
  await pool.query("DELETE FROM categories WHERE id=$1", [category]);
  await pool.query("DELETE FROM refresh_tokens WHERE user_id=$1", [seller]);
  await pool.query("DELETE FROM users WHERE id=$1", [seller]);
  for (const key of cloudKeys)
    if (originalCloud[key] === undefined) delete process.env[key];
    else process.env[key] = originalCloud[key];
  if (originalGeoapify === undefined) delete process.env.GEOAPIFY_API_KEY;
  else process.env.GEOAPIFY_API_KEY = originalGeoapify;
  await pool.end();
});

async function listing(name, location, approved = true) {
  const auction = await insertCatalogAuction(seller, {
    categoryId: category,
    name,
    condition: "Good",
    description: "Location test",
    story: "",
    shippingInfo: "",
    specifications: {},
    images: [],
    location,
    startingPrice: "100000",
    customIncrement: "10000",
    depositAmount: "10000",
    startTime: new Date(Date.now() - 60000).toISOString(),
    endTime: new Date(Date.now() + 3600000).toISOString(),
  });
  auctions.push(auction.id);
  products.push(auction.product_id);
  if (approved)
    await pool.query("UPDATE auctions SET approval_status='APPROVED' WHERE id=$1", [auction.id]);
  return auction;
}
function catalog(params = {}) {
  return listAuctions(new URL("http://local/?" + new URLSearchParams({ category, ...params })));
}

test("nearby filter handles missing values, zero coordinates and invalid radius", () => {
  assert.equal(nearbyInput(new URL("http://local")), null);
  assert.deepEqual(nearbyInput(new URL("http://local/?latitude=0&longitude=0&radiusKm=1")), {
    latitude: 0,
    longitude: 0,
    radiusKm: 1,
  });
  for (const query of [
    "latitude=1",
    "latitude=&longitude=1&radiusKm=2",
    "latitude=91&longitude=1&radiusKm=2",
    "latitude=1&longitude=NaN&radiusKm=2",
    "latitude=1&longitude=1&radiusKm=-1",
    "latitude=1&longitude=1&radiusKm=501",
  ])
    assert.throws(() => nearbyInput(new URL("http://local/?" + query)));
});
test("DB radius filtering excludes unknown positions and pending auctions, paginates and sorts by distance", async () => {
  const center = await listing("At center", {
    label: "Test center",
    latitude: 10.77,
    longitude: 106.69,
  });
  const next = await listing("One km away", {
    label: "Test nearby",
    latitude: 10.78,
    longitude: 106.69,
  });
  await listing("Outside radius", { label: "Test far", latitude: 21.03, longitude: 105.85 });
  await listing("Legacy without position", null);
  await listing(
    "Unapproved at center",
    { label: "Test pending", latitude: 10.77, longitude: 106.69 },
    false,
  );
  const params = {
    latitude: "10.77",
    longitude: "106.69",
    radiusKm: "5",
    sort: "nearest",
    limit: "1",
  };
  const first = await catalog(params),
    second = await catalog({ ...params, page: "2" });
  assert.equal(first.pagination.total, 2);
  assert.equal(first.pagination.totalPages, 2);
  assert.equal(first.items[0].id, center.id);
  assert.ok(first.items[0].distance_km < 0.01);
  assert.equal(second.items[0].id, next.id);
  assert.ok(second.items[0].distance_km > 1 && second.items[0].distance_km < 1.2);
  assert.equal(first.items[0].approval_status, "APPROVED");
  const all = await catalog();
  assert.equal(all.pagination.total, 4);
  assert.ok(all.items.every((row) => row.distance_km === null));
  await assert.rejects(catalog({ sort: "nearest" }), (error) => error.status === 422);
  const wrapped = await listing("Across antimeridian", {
    label: "Date line test",
    latitude: 0,
    longitude: -179.99,
  });
  const result = await catalog({
    latitude: "0",
    longitude: "179.99",
    radiusKm: "3",
    sort: "nearest",
  });
  assert.equal(result.items[0].id, wrapped.id);
  assert.ok(result.items[0].distance_km < 2.3);
});
test("location DB constraint rejects incomplete coordinates", async () => {
  await assert.rejects(
    pool.query("UPDATE products SET latitude=91 WHERE id=$1", [products[0]]),
    (error) => error.code === "23514",
  );
  await assert.rejects(
    pool.query("UPDATE products SET longitude=NULL WHERE id=$1", [products[0]]),
    (error) => error.code === "23514",
  );
});
test("image endpoint requires auth, checks magic bytes and size, signs upstream upload without exposing secret", async () => {
  for (const key of cloudKeys) delete process.env[key];
  assert.equal((await fetch(base + "uploads/config")).status, 401);
  assert.equal((await fetch(base + "uploads/images", { method: "POST" })).status, 401);
  const headers = { Authorization: "Bearer " + token };
  assert.equal((await fetch(base + "uploads/images", { method: "POST", headers })).status, 503);
  assert.throws(
    () => validateImage({ buffer: Buffer.from("<svg/>"), mimetype: "image/png" }),
    (error) => error.status === 422,
  );
  assert.throws(
    () => validateImage({ buffer: png, mimetype: "image/jpeg" }),
    (error) => error.status === 422,
  );
  assert.throws(
    () => validateImage({ buffer: Buffer.alloc(5 * 1024 * 1024 + 1), mimetype: "image/png" }),
    (error) => error.status === 413,
  );
  assert.equal(validateImage({ buffer: png, mimetype: "image/png" }), "image/png");
  process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
  process.env.CLOUDINARY_API_KEY = "test-key";
  process.env.CLOUDINARY_API_SECRET = "test-secret";
  assert.equal(uploadConfiguration().enabled, true);
  const config = await (await fetch(base + "uploads/config", { headers })).text();
  assert.ok(!config.includes("test-secret"));
  assert.ok(!config.includes("test-key"));
  const realFetch = globalThis.fetch;
  let upstream = 0;
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith("https://api.cloudinary.com/")) {
      upstream++;
      const form = options.body;
      const signed = ["folder", "public_id", "timestamp"]
        .map((key) => `${key}=${form.get(key)}`)
        .join("&");
      assert.equal(
        form.get("signature"),
        createHash("sha256")
          .update(signed + "test-secret")
          .digest("hex"),
      );
      assert.equal(form.get("folder"), `dau-gia/products/${seller}`);
      return Response.json({
        secure_url: "https://res.cloudinary.com/test-cloud/image/upload/test.png",
        width: 1,
        height: 1,
      });
    }
    return realFetch(url, options);
  };
  try {
    const form = new FormData();
    form.set("file", new Blob([png], { type: "image/png" }), "test.png");
    const response = await fetch(base + "uploads/images", { method: "POST", headers, body: form });
    assert.equal(response.status, 201);
    assert.equal((await response.json()).data.width, 1);
    assert.equal(upstream, 1);
    const big = new FormData();
    big.set(
      "file",
      new Blob([Buffer.alloc(5 * 1024 * 1024 + 1)], { type: "image/png" }),
      "big.png",
    );
    assert.equal(
      (await fetch(base + "uploads/images", { method: "POST", headers, body: big })).status,
      413,
    );
    assert.equal(upstream, 1);
  } finally {
    globalThis.fetch = realFetch;
  }
});
test("manual geocoding is cached and returns only bounded labels and coordinates", async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(new URL(url).hostname, "nominatim.openstreetmap.org");
    assert.ok(options.headers["User-Agent"].includes("dau-gia-project"));
    return Response.json([
      { place_id: 1, display_name: "Test location", lat: "10.77", lon: "106.69" },
    ]);
  };
  try {
    const q = "Discovery " + randomUUID();
    const first = await searchLocations(q);
    assert.deepEqual(await searchLocations(q), first);
    assert.equal(calls, 1);
    assert.equal(first[0].latitude, 10.77);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("reverse geocoding returns a nearby name while preserving original GPS and caching rounded coordinates", async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url) => {
    calls++;
    const u = new URL(url);
    assert.equal(u.pathname, "/reverse");
    assert.equal(u.searchParams.get("lat"), "10.772");
    assert.equal(u.searchParams.get("zoom"), "14");
    return Response.json({
      display_name: "Phường Bến Thành, Thành phố Hồ Chí Minh, Việt Nam",
      lat: "10.8",
      lon: "106.7",
    });
  };
  try {
    const first = await reverseLocation({ latitude: 10.77181, longitude: 106.69742 });
    assert.equal(first.latitude, 10.77181);
    assert.equal(first.longitude, 106.69742);
    assert.match(first.label, /Bến Thành/);
    const second = await reverseLocation({ latitude: 10.77182, longitude: 106.69743 });
    assert.equal(second.latitude, 10.77182);
    assert.equal(calls, 1);
    for (const input of [
      {},
      { latitude: "", longitude: 1 },
      { latitude: null, longitude: null },
      { latitude: 91, longitude: 1 },
      { latitude: 1, longitude: 181 },
    ])
      await assert.rejects(reverseLocation(input));
  } finally {
    globalThis.fetch = realFetch;
  }
});
test("reverse geocoding reports unavailable and malformed addresses without caching failures", async () => {
  const realFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ error: "Unable to geocode" }, { status: 404 });
    await assert.rejects(
      reverseLocation({ latitude: 30, longitude: 30 }),
      (error) => error.status === 404,
    );
    globalThis.fetch = async () => Response.json({ display_name: null });
    await assert.rejects(
      reverseLocation({ latitude: 30, longitude: 30 }),
      (error) => error.status === 502,
    );
    globalThis.fetch = async () => Response.json({ display_name: "Recovered address" });
    assert.equal(
      (await reverseLocation({ latitude: 30, longitude: 30 })).label,
      "Recovered address",
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("Geoapify supports search and reverse without exposing the key or changing GPS", async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  process.env.GEOAPIFY_API_KEY = "test-geocoding-key";
  globalThis.fetch = async (url) => {
    calls++;
    const u = new URL(url);
    assert.equal(u.origin, "https://api.geoapify.com");
    assert.equal(u.searchParams.get("apiKey"), "test-geocoding-key");
    assert.equal(u.searchParams.get("format"), "json");
    assert.equal(u.searchParams.get("lang"), "vi");
    if (u.pathname.endsWith("/reverse")) {
      assert.equal(u.searchParams.get("lat"), "10.772");
      assert.equal(u.searchParams.get("type"), "street");
    } else {
      assert.ok(u.searchParams.get("text"));
    }
    return Response.json({
      results: [
        {
          place_id: "geo-test",
          formatted: "Đường Lê Lợi, Bến Thành, Thành phố Hồ Chí Minh, Việt Nam",
          lat: 10.8,
          lon: 106.7,
        },
      ],
    });
  };
  try {
    const result = await reverseLocation({ latitude: 10.77181, longitude: 106.69742 });
    assert.equal(result.provider, "geoapify");
    assert.equal(result.latitude, 10.77181);
    assert.equal(result.longitude, 106.69742);
    assert.match(result.label, /Bến Thành/);
    assert.ok(!JSON.stringify(result).includes("test-geocoding-key"));
    await reverseLocation({ latitude: 10.77182, longitude: 106.69743 });
    assert.equal(calls, 1);
    const query = "Geoapify " + randomUUID();
    const list = await searchLocations(query);
    assert.equal(list[0].provider, "geoapify");
    assert.equal(list[0].latitude, 10.8);
    assert.ok(!JSON.stringify(list).includes("test-geocoding-key"));
    assert.equal((await searchLocations(query))[0].id, "geo-test");
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.GEOAPIFY_API_KEY;
  }
});
test("Geoapify handles invalid keys, empty addresses and recovery without storing errors", async () => {
  const realFetch = globalThis.fetch;
  process.env.GEOAPIFY_API_KEY = "test-recovery-key";
  try {
    globalThis.fetch = async () => Response.json({ message: "Invalid apiKey" }, { status: 401 });
    await assert.rejects(
      reverseLocation({ latitude: 40.123, longitude: 40.123 }),
      (e) => e.status === 503 && !e.message.includes("test-recovery-key"),
    );
    globalThis.fetch = async () => Response.json({ results: [] });
    await assert.rejects(
      reverseLocation({ latitude: 40.123, longitude: 40.123 }),
      (e) => e.status === 404,
    );
    globalThis.fetch = async () =>
      Response.json({ results: [{ formatted: "Recovered named location" }] });
    assert.equal(
      (await reverseLocation({ latitude: 40.123, longitude: 40.123 })).label,
      "Recovered named location",
    );
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.GEOAPIFY_API_KEY;
  }
});
