/**
 * Kiểm thử các luồng thật trên Chrome: tài khoản, đấu giá, ví, quản trị và đăng ký theo quy chế.
 */
import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID, randomBytes, createHash } from "node:crypto";

const clientRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const backendRoot =
  process.env.E2E_BACKEND_DIR || path.resolve(clientRoot, "../../../BE/auctionweb123/server");
const backendRequire = createRequire(path.join(backendRoot, "package.json"));
backendRequire("dotenv").config({
  path: path.join(backendRoot, ".env"),
  quiet: true,
});
const { Pool } = backendRequire("pg");
const base = process.env.E2E_API_URL || "http://127.0.0.1:5000";
const ui = process.env.E2E_UI_URL || "http://127.0.0.1:5173";
for (const value of [base, ui, process.env.DATABASE_URL])
  if (!["localhost", "127.0.0.1", "::1"].includes(new URL(value).hostname))
    throw new Error("E2E chỉ được chạy trên hệ thống local.");
const tag = Date.now(),
  users = [],
  auctions = [];
let admin, seller, buyerA, buyerB, category, realtimeAuction;
const errors = [];

/**
 * Gửi HTTP kèm token và timeout; chuẩn hóa lỗi, báo hết phiên khi máy chủ trả 401.
 */
async function api(route, body, token) {
  const response = await fetch(base + "/api/" + route, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`${route}: ${response.status} ${JSON.stringify(result)}`);
  return result.data;
}
async function register(name) {
  const session = await api("auth/register", {
    email: `e2e-${tag}-${name}@test.invalid`,
    fullName: `QA ${name}`,
    password: "BrowserTest123!",
  });
  users.push(session.user.id);
  expect(session.token).toBeUndefined();
  const fixtureDb = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    if (name === "Verification")
      await fixtureDb.query("UPDATE users SET email_verification_required=false WHERE id=$1", [
        session.user.id,
      ]);
    else
      await fixtureDb.query("UPDATE users SET email_verified_at=now() WHERE id=$1", [
        session.user.id,
      ]);
  } finally {
    await fixtureDb.end();
  }
  return api("auth/login", { email: session.user.email, password: "BrowserTest123!" });
}
async function createAuction(
  name,
  {
    start = Date.now() - 60000,
    end = Date.now() + 3600000,
    price = "100000",
    deposit = "10000",
    step = "10000",
    location = { label: "E2E HCM", latitude: 10.77, longitude: 106.69 },
    qualityRequested = false,
  } = {},
) {
  const value = await api(
    "auctions",
    {
      categoryId: category.id,
      name: `E2E ${name} ${tag}`,
      qualityRequested,
      condition: "Excellent",
      description: "Mô tả sản phẩm kiểm thử trình duyệt.",
      story: "Một sản phẩm dành riêng cho kiểm thử.",
      shippingInfo: "Giao nhận theo thỏa thuận.",
      specifications: {
        material: "Steel",
        dimensions: "36mm",
        origin: "Japan",
        includes: "Box",
      },
      images: [ui + "/src/assets/hero.png"],
      location,
      startingPrice: price,
      customIncrement: step,
      depositAmount: deposit,
      startTime: new Date(start).toISOString(),
      endTime: new Date(end).toISOString(),
    },
    seller.token,
  );
  auctions.push(value);
  await api(
    `admin/auctions/${value.id}/review`,
    { status: "APPROVED", reason: "E2E approved" },
    admin.token,
  );
  return value;
}
async function contextFor(browser, session) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    timezoneId: "Asia/Ho_Chi_Minh",
  });
  await context.addInitScript((value) => {
    sessionStorage.setItem("auction-session", JSON.stringify(value));
    localStorage.setItem("found-language", "vi");
  }, session);
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  return { context, page };
}
async function expectToastAboveDialog(page) {
  await expect(page.locator(".found-toast-error").last()).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible();
  const visible = await page.evaluate(() => {
    const toast =
      document.querySelector(".found-toast-error:last-child") ||
      [...document.querySelectorAll(".found-toast-error")].at(-1);
    const stack = document.querySelector(".found-toast-stack"),
      overlay = document.querySelector(".found-modal-overlay");
    const rect = toast.getBoundingClientRect(),
      hit = document.elementFromPoint(rect.left + 20, rect.top + 20);
    return (
      Number(getComputedStyle(stack).zIndex) > Number(getComputedStyle(overlay).zIndex) &&
      !!hit?.closest(".found-toast")
    );
  });
  expect(visible).toBe(true);
}
test.beforeAll(async () => {
  admin = await api("auth/login", {
    email: process.env.E2E_ADMIN_EMAIL || "admin@auction.local",
    password: process.env.E2E_ADMIN_PASSWORD || process.env.SEED_PASSWORD,
  });
  seller = await register("Seller");
  buyerA = await register("BuyerA");
  buyerB = await register("BuyerB");
  await api("admin/users/" + seller.user.id + "/verify", { verified: true }, admin.token);
  seller.user.verified = true;
  // Chỉ xác thực fixture local để test các chức năng yêu cầu email; không sửa tài khoản mẫu.
  const fixtureDb = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await fixtureDb.query("UPDATE users SET email_verified_at=now() WHERE id=ANY($1::uuid[])", [
      [seller.user.id, buyerA.user.id, buyerB.user.id],
    ]);
  } finally {
    await fixtureDb.end();
  }
  for (const account of [seller, buyerA, buyerB]) account.user.emailVerified = true;
  for (const buyer of [buyerA, buyerB]) {
    await api(`admin/users/${buyer.user.id}/verify`, { verified: true }, admin.token);
    buyer.user.verified = true;
    await api("wallet/topups", { amount: "3000000", requestKey: randomUUID() }, buyer.token);
  }
  category = (await api("categories"))[0];
  realtimeAuction = await createAuction("Realtime");
});
test.afterAll(async () => {
  const db = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const ids = auctions.map((a) => a.id),
      products = auctions.map((a) => a.product_id);
    if (ids.length) {
      await db.query(
        "DELETE FROM payment_events WHERE payment_id IN (SELECT p.id FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.auction_id=ANY($1::uuid[]))",
        [ids],
      );
      await db.query(
        "DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE auction_id=ANY($1::uuid[]))",
        [ids],
      );
      for (const table of [
        "orders",
        "bids",
        "deposits",
        "wallet_transactions",
        "watchlists",
        "auction_moderation_reviews",
        "auction_status_histories",
      ])
        await db.query(`DELETE FROM ${table} WHERE auction_id=ANY($1::uuid[])`, [ids]);
      await db.query("DELETE FROM auctions WHERE id=ANY($1::uuid[])", [ids]);
      await db.query("DELETE FROM product_images WHERE product_id=ANY($1::uuid[])", [products]);
      await db.query("DELETE FROM products WHERE id=ANY($1::uuid[])", [products]);
    }
    if (users.length) {
      for (const table of ["wallet_transactions", "watchlists", "refresh_tokens", "notifications"])
        await db.query(`DELETE FROM ${table} WHERE user_id=ANY($1::uuid[])`, [users]);
      await db.query("DELETE FROM wallets WHERE user_id=ANY($1::uuid[])", [users]);
      await db.query("DELETE FROM users WHERE id=ANY($1::uuid[])", [users]);
    }
  } finally {
    await db.end();
  }
});

test("Login error toast remains visible above the open popup", async ({ page }) => {
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(buyerA.user.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("WrongPassword123!");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Đăng nhập", exact: true })
    .last()
    .click();
  await expectToastAboveDialog(page);
  await page.screenshot({
    path: "test-results/toast-over-login-popup.png",
    fullPage: true,
  });
  await page.getByLabel("Mật khẩu", { exact: true }).fill("BrowserTest123!");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Đăng nhập", exact: true })
    .last()
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mở tài khoản", exact: true })).toBeVisible();
  await expect(page.locator(".lot-grid .lot-card").first()).toBeVisible();
  expect(
    await page
      .locator(".lot-grid")
      .evaluate((node) => getComputedStyle(node).gridTemplateColumns.split(" ").length),
  ).toBeGreaterThan(1);
  expect(
    await page
      .locator(".lot-grid .lot-card")
      .first()
      .evaluate((node) => node.getBoundingClientRect().height),
  ).toBeLessThan(650);
  await page.screenshot({
    path: "test-results/home-catalog-desktop.png",
    fullPage: true,
  });
});

test("Two browsers receive live prices; concurrent bids accept one; reconnect restores snapshot", async ({
  browser,
}) => {
  const first = await contextFor(browser, buyerA),
    second = await contextFor(browser, buyerB);
  const frames = [];
  for (const p of [first.page, second.page])
    p.on("websocket", (ws) =>
      ws.on("framereceived", (event) => {
        if (String(event.payload).includes("auction:updated")) frames.push(String(event.payload));
      }),
    );
  try {
    await Promise.all([
      first.page.goto(`/product/${realtimeAuction.id}`),
      second.page.goto(`/product/${realtimeAuction.id}`),
    ]);
    for (const { page } of [first, second]) {
      await expect(page.locator(".found-connection")).toContainText("Đã kết nối trực tiếp");
      await page.getByRole("button", { name: "Đặt cọc để tham gia", exact: true }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page
        .getByRole("checkbox", {
          name: "Tôi đã đọc và đồng ý quy chế phiên đấu giá",
        })
        .check();
      await page.getByRole("button", { name: "Xác nhận đặt cọc", exact: true }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Trả giá ngay", exact: true })).toBeEnabled();
    }
    // Chặn HTTP đọc phiên/lịch sử ở người đang xem: socket vẫn phải cập nhật trực tiếp.
    const detailPattern = new RegExp(
      "/api/auctions/" + realtimeAuction.id + "(?:/bids)?(?:[?].*)?$",
    );
    let blockedReads = 0;
    const blockReads = (route) => {
      if (route.request().method() === "GET") {
        blockedReads++;
        return route.abort("failed");
      }
      return route.continue();
    };
    await second.page.route(detailPattern, blockReads);
    await first.page.getByRole("button", { name: "Trả giá ngay", exact: true }).click();
    await first.page.getByLabel("Giá bạn muốn trả (VND)").fill("100000");
    await first.page.getByRole("button", { name: "Xác nhận trả giá", exact: true }).click();
    await expect(first.page.getByRole("dialog")).toHaveCount(0);
    await expect(second.page.locator(".found-history tbody tr")).toHaveCount(1, { timeout: 4000 });
    await expect(second.page.getByTestId("current-price")).toContainText("100.000");
    expect(blockedReads).toBe(0);
    await second.page.unroute(detailPattern, blockReads);
    for (const { page } of [first, second]) {
      await page.getByRole("button", { name: "Trả giá ngay", exact: true }).click();
      await page.getByLabel("Giá bạn muốn trả (VND)").fill("110000");
    }
    const responses = [first.page, second.page].map((page) =>
      page.waitForResponse(
        (response) =>
          response.url().endsWith(`/auctions/${realtimeAuction.id}/bids`) &&
          response.request().method() === "POST",
      ),
    );
    await Promise.all(
      [first.page, second.page].map((page) =>
        page.getByRole("button", { name: "Xác nhận trả giá", exact: true }).click(),
      ),
    );
    const statuses = await Promise.all(
      responses.map(async (response) => (await response).status()),
    );
    expect([...statuses].sort()).toEqual([201, 409]);
    const loser = statuses[0] === 409 ? first.page : second.page;
    await expectToastAboveDialog(loser);
    await loser.screenshot({
      path: "test-results/price-conflict-toast-over-popup.png",
      fullPage: true,
    });
    for (const { page } of [first, second])
      await expect(page.getByTestId("current-price")).toContainText("110.000", {
        timeout: 4000,
      });
    expect(frames.length).toBeGreaterThan(0);
    await loser.getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
    await second.context.setOffline(true);
    await expect(second.page.locator(".found-connection")).toContainText("Đang kết nối lại");
    await first.page.getByRole("button", { name: "Trả giá ngay", exact: true }).click();
    await first.page.getByLabel("Giá bạn muốn trả (VND)").fill("120000");
    await first.page.getByRole("button", { name: "Xác nhận trả giá", exact: true }).click();
    await expect(first.page.getByRole("dialog")).toHaveCount(0);
    await second.context.setOffline(false);
    await expect(second.page.locator(".found-connection")).toContainText("Đã kết nối trực tiếp");
    await expect(second.page.getByTestId("current-price")).toContainText("120.000");
    const snapshot = await api(`auctions/${realtimeAuction.id}`);
    expect(snapshot.bid_count).toBe(3);
    expect(snapshot.current_price).toBe("120000");
    // Drop the HTTP reply after the database accepted it. Retry must reuse the same UUID.
    await first.page.route(
      `**/api/auctions/${realtimeAuction.id}/bids`,
      async (route) => {
        await route.fetch();
        await route.abort("failed");
      },
      { times: 1 },
    );
    await first.page.getByRole("button", { name: "Trả giá ngay", exact: true }).click();
    await first.page.getByLabel("Giá bạn muốn trả (VND)").fill("130000");
    await first.page.getByRole("button", { name: "Xác nhận trả giá", exact: true }).click();
    await expect(
      first.page.getByRole("button", {
        name: "Kiểm tra lại lượt đã gửi",
        exact: true,
      }),
    ).toBeVisible();
    await expect(first.page.getByTestId("current-price")).toContainText("130.000");
    await first.page.getByRole("button", { name: "Kiểm tra lại lượt đã gửi", exact: true }).click();
    await expect(first.page.getByRole("dialog")).toHaveCount(0);
    const retried = await api(`auctions/${realtimeAuction.id}`);
    expect(retried.bid_count).toBe(4);
    expect(retried.current_price).toBe("130000");
    await first.page.getByRole("tab", { name: "Thông số", exact: true }).click();
    await expect(first.page.getByRole("tabpanel")).toContainText("Steel");
    await first.page.screenshot({
      path: "test-results/product-detail-desktop.png",
      fullPage: true,
    });
    await second.page.setViewportSize({ width: 390, height: 844 });
    await second.page.screenshot({
      path: "test-results/product-detail-mobile.png",
      fullPage: true,
    });
    expect(
      await second.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  } finally {
    await first.context.close();
    await second.context.close();
  }
});

test("A delayed HTTP snapshot cannot roll back a newer socket price or history", async ({
  browser,
}) => {
  const auction = await createAuction("Socket stale HTTP");
  await api(
    "auctions/" + auction.id + "/join",
    { acceptRules: true, rulesVersion: "2026-12-04" },
    buyerA.token,
  );
  await api(
    "auctions/" + auction.id + "/bids",
    { amount: "100000", requestKey: randomUUID() },
    buyerA.token,
  );
  const view = await contextFor(browser, buyerB);
  let heldRoute;
  try {
    await view.page.goto("/product/" + auction.id);
    await expect(view.page.locator(".found-connection")).toContainText("Đã kết nối trực tiếp");
    await expect(view.page.locator(".found-history tbody tr")).toHaveCount(1);
    const old = await api("auctions/" + auction.id, undefined, buyerB.token);
    let capture;
    const captured = new Promise((resolve) => {
      capture = resolve;
    });
    const pattern = "**/api/auctions/" + auction.id;
    await view.page.route(
      pattern,
      (route) => {
        heldRoute = route;
        capture();
      },
      { times: 1 },
    );
    await view.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await captured;
    await api(
      "auctions/" + auction.id + "/bids",
      { amount: "110000", requestKey: randomUUID() },
      buyerA.token,
    );
    await expect(view.page.getByTestId("current-price")).toContainText("110.000");
    await expect(view.page.locator(".found-history tbody tr")).toHaveCount(2);
    await view.page.evaluate(() => {
      window.socketPrices = [];
      const price = document.querySelector('[data-testid="current-price"]');
      new MutationObserver(() => window.socketPrices.push(price.textContent)).observe(price, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    });
    const fresh = view.page.waitForResponse(
      async (response) =>
        response.url().endsWith("/api/auctions/" + auction.id) &&
        response.request().method() === "GET" &&
        (await response.json()).data?.bid_count === 2,
    );
    await heldRoute.fulfill({ json: { success: true, data: old } });
    heldRoute = null;
    await fresh;
    await expect(view.page.getByTestId("current-price")).toContainText("110.000");
    await expect(view.page.locator(".found-history tbody tr")).toHaveCount(2);
    const prices = await view.page.evaluate(() => window.socketPrices);
    expect(prices.every((price) => !price.includes("100.000"))).toBe(true);
  } finally {
    await heldRoute?.abort().catch(() => {});
    await view.context.close();
  }
});

test("Wallet, saved items, settlement/refund and payment are connected to real APIs", async ({
  browser,
}) => {
  const { context, page } = await contextFor(browser, buyerA);
  try {
    const before = await api("wallet", undefined, buyerA.token);
    await page.goto("/profile?tab=wallet");
    await page.getByRole("button", { name: "Nạp tiền demo", exact: true }).click();
    await page.getByLabel("Số tiền (VND)").fill("500000");
    await page.getByRole("button", { name: "Xác nhận nạp demo", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect
      .poll(async () => (await api("wallet", undefined, buyerA.token)).balance)
      .toBe((BigInt(before.balance) + 500000n).toString());
    await page.goto(`/product/${realtimeAuction.id}`);
    await page.getByRole("button", { name: "Lưu sản phẩm", exact: true }).click();
    await expect(page.getByRole("button", { name: "Đã lưu sản phẩm", exact: true })).toBeVisible();
    await page.goto("/profile?tab=saved");
    await expect(page.locator(".found-saved-row")).toContainText(
      realtimeAuction.id ? "E2E Realtime" : "",
    );
    const ending = await createAuction("Payment", {
      end: Date.now() + 4500,
      price: "50000",
      deposit: "10000",
      step: "10000",
    });
    await api(
      `auctions/${ending.id}/join`,
      { acceptRules: true, rulesVersion: "2026-12-04" },
      buyerA.token,
    );
    await api(
      `auctions/${ending.id}/join`,
      { acceptRules: true, rulesVersion: "2026-12-04" },
      buyerB.token,
    );
    await api(
      `auctions/${ending.id}/bids`,
      { amount: "50000", requestKey: randomUUID() },
      buyerA.token,
    );
    let order;
    await expect
      .poll(
        async () => {
          order = (await api("orders", undefined, buyerA.token)).find(
            (o) => o.auction_id === ending.id,
          );
          return order?.status;
        },
        { timeout: 15000 },
      )
      .toBe("PENDING_PAYMENT");
    expect(
      (await api("me/deposits", undefined, buyerB.token)).find((d) => d.auction_id === ending.id)
        .status,
    ).toBe("REFUNDED");
    await page.goto("/profile?tab=orders");
    const card = page
      .locator(".found-order-card")
      .filter({ hasText: ending.id ? "E2E Payment" : "" });
    await card.getByRole("button", { name: /Thanh toán phần còn lại/ }).click();
    await page.getByRole("button", { name: "Xác nhận thanh toán", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(card).toContainText("Đã thanh toán");
    expect(
      (await api("orders", undefined, buyerA.token)).find((o) => o.id === order.id).status,
    ).toBe("PAID");
    await page.getByRole("button", { name: /Thông báo,/ }).click();
    await expect(page.locator("#notification-inbox")).toContainText("Thanh toán thành công");
    await page.getByRole("button", { name: "Đọc tất cả", exact: true }).click();
    await expect
      .poll(async () => (await api("notifications", undefined, buyerA.token)).unread)
      .toBe(0);
    await page.screenshot({
      path: "test-results/dashboard-orders.png",
      fullPage: true,
    });
    await page.goto("/profile?tab=wallet");
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("button", { name: "Nạp tiền demo", exact: true })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({
      path: "test-results/wallet-mobile.png",
      fullPage: true,
    });
  } finally {
    await context.close();
  }
});

test("Seller creates a detailed product, admin reviews it and verifies the seller", async ({
  browser,
}) => {
  const selling = await contextFor(browser, seller),
    moderating = await contextFor(browser, admin);
  try {
    const name = `E2E UI Listing ${tag}`;
    await selling.context.grantPermissions(["geolocation"]);
    await selling.context.setGeolocation({ latitude: 10.77, longitude: 106.69 });
    await selling.page.route("**/api/uploads/config", (route) =>
      route.fulfill({
        json: { success: true, data: { enabled: true, maxBytes: 5242880, maxImages: 8 } },
      }),
    );
    await selling.page.route("**/api/uploads/images", (route) =>
      route.fulfill({
        status: 201,
        json: { success: true, data: { url: ui + "/src/assets/hero.png" } },
      }),
    );
    await selling.page.route("**/api/locations/reverse?*", (route) =>
      route.fulfill({
        json: {
          success: true,
          data: {
            label: "Phường Bến Thành, TP. Hồ Chí Minh",
            provider: "geoapify",
            latitude: 10.77,
            longitude: 106.69,
          },
        },
      }),
    );
    await selling.page.goto("/create-auction");
    await selling.page.getByLabel("Ảnh từ máy tính", { exact: true }).setInputFiles({
      name: "product.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await expect(selling.page.locator(".upload-status")).toContainText("Đã tải");
    await selling.page.getByRole("button", { name: "Dùng vị trí hiện tại", exact: true }).click();
    await expect(selling.page.locator(".location-selected")).toContainText("Phường Bến Thành");
    await selling.page.getByLabel("Tên sản phẩm", { exact: true }).fill(name);
    await selling.page.getByLabel("Tình trạng", { exact: true }).fill("Như mới");
    await selling.page
      .getByLabel("Mô tả chi tiết", { exact: true })
      .fill("Mô tả được tạo bằng giao diện thực.");
    await selling.page.getByLabel("Chất liệu", { exact: true }).fill("Wood");
    const end = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .format(new Date(Date.now() + 3600000))
      .replace(" ", "T");
    await selling.page.getByLabel("Kết thúc", { exact: true }).fill(end);
    await selling.page.getByRole("button", { name: "Xem lại phiên đấu giá", exact: true }).click();
    await expect(selling.page.locator(".found-listing-review")).toContainText(name);
    const created = selling.page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/auctions") && response.request().method() === "POST",
    );
    await selling.page
      .getByRole("button", { name: "Gửi duyệt phiên đấu giá", exact: true })
      .click();
    const value = (await (await created).json()).data;
    auctions.push(value);
    await expect(selling.page.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(selling.page.locator(".product-main-image .approval-mark")).toHaveCount(0);
    await expect(selling.page.locator(".found-live-heading")).toContainText("Chờ duyệt");
    // Seller đã được duyệt để đăng bán; thu hồi rồi duyệt lại để kiểm thao tác admin trong UI.
    await api("admin/users/" + seller.user.id + "/verify", { verified: false }, admin.token);
    await moderating.page.goto("/profile?tab=admin");
    const row = moderating.page.locator(".found-moderation-row").filter({ hasText: name });
    await row.getByRole("button", { name: "Xét duyệt", exact: true }).click();
    await moderating.page
      .getByLabel("Ghi chú / lý do")
      .fill("Thông tin đã được kiểm tra trên giao diện.");
    await moderating.page.getByRole("button", { name: "Lưu kết quả duyệt", exact: true }).click();
    await expect(moderating.page.getByRole("dialog")).toHaveCount(0);
    const userRow = moderating.page.getByRole("row").filter({ hasText: seller.user.email });
    await userRow.getByRole("button", { name: "Xác minh", exact: true }).click();
    await moderating.page.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await expect(userRow).toContainText("Đã xác minh");
    expect((await api(`auctions/${value.id}`)).specifications.material).toBe("Wood");
    await expect(selling.page.locator(".found-live-heading")).toContainText("Đang diễn ra");
    await moderating.page.screenshot({
      path: "test-results/admin-dashboard.png",
      fullPage: true,
    });
    expect(errors).toEqual([]);
  } finally {
    await selling.context.close();
    await moderating.context.close();
  }
});

test("Admin filters auction results, exports CSV and views online topups", async ({ browser }) => {
  await createAuction("Report", { end: Date.now() + 2000 });
  await expect
    .poll(
      async () =>
        (
          await api(
            "admin/reports/auctions?search=E2E%20Report&status=ENDED",
            undefined,
            admin.token,
          )
        ).summary.total,
    )
    .toBeGreaterThan(0);
  const { context, page } = await contextFor(browser, admin);
  try {
    await page.goto("/profile?tab=results");
    await expect(page.getByRole("heading", { name: "Kết quả đấu giá & dòng tiền" })).toBeVisible();
    await page.getByLabel("Tìm theo sản phẩm hoặc người bán").fill("E2E Report");
    await page.getByLabel("Trạng thái báo cáo").selectOption("ENDED");
    const loaded = page.waitForResponse(
      (r) => r.url().includes("/api/admin/reports/auctions?") && r.url().includes("status=ENDED"),
    );
    await page.getByRole("button", { name: "Lọc kết quả", exact: true }).click();
    expect((await (await loaded).json()).data.summary.total).toBeGreaterThan(0);
    await expect(page.locator(".found-table")).toContainText("E2E Report");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Xuất CSV", exact: true }).click();
    expect((await download).suggestedFilename()).toBe("ket-qua-dau-gia.csv");
    await page.screenshot({
      path: "test-results/admin-auction-results.png",
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.goto("/profile?tab=topups");
    await expect(page.getByRole("heading", { name: "Đối chiếu yêu cầu nạp ví" })).toBeVisible();
    await page.goto("/profile?tab=wallet");
    await expect(page.getByRole("heading", { name: "Nạp qua cổng thanh toán" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Nạp qua VNPAY", exact: true })).toBeDisabled();
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test("Scheduled registration requires rules consent, blocks early bids and publishes no-bid result", async ({
  browser,
}) => {
  const scheduled = await createAuction("Scheduled", {
    start: Date.now() + 60000,
    end: Date.now() + 3600000,
  });
  const { context, page } = await contextFor(browser, buyerA);
  const before = await api("wallet", undefined, buyerA.token);
  try {
    await page.goto("/product/" + scheduled.id);
    await page.getByRole("button", { name: "Đặt cọc trước giờ mở phiên", exact: true }).click();
    const confirm = page.getByRole("button", {
      name: "Xác nhận đặt cọc",
      exact: true,
    });
    await expect(confirm).toBeDisabled();
    await expect(page.getByRole("dialog")).toContainText("Trả giá lên thủ công");
    await page
      .getByRole("checkbox", {
        name: "Tôi đã đọc và đồng ý quy chế phiên đấu giá",
      })
      .check();
    await confirm.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByRole("button", {
        name: "Đã đặt cọc · chờ mở phiên",
        exact: true,
      }),
    ).toBeDisabled();
    const detail = await api("auctions/" + scheduled.id, undefined, buyerA.token);
    expect(detail.participation.rules_version).toBe("2026-12-04");
    const rejected = await fetch(base + "/api/auctions/" + scheduled.id + "/bids", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + buyerA.token,
      },
      body: JSON.stringify({ amount: "100000", requestKey: randomUUID() }),
    });
    expect(rejected.status).toBe(409);
    const db = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
      await db.query(
        "UPDATE auctions SET start_time=now()-interval '2 minutes',end_time=now()-interval '1 minute' WHERE id=$1",
        [scheduled.id],
      );
    } finally {
      await db.end();
    }
    const outcome = await api("auctions/" + scheduled.id + "/result");
    expect(outcome.outcome).toBe("NO_BIDS");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Kết quả phiên đấu giá" })).toBeVisible();
    await expect(page.locator(".found-product-page")).toContainText("Không có lượt trả giá hợp lệ");
    expect((await api("wallet", undefined, buyerA.token)).balance).toBe(before.balance);
    expect(errors).toEqual([]);
    await page.screenshot({
      path: "test-results/auction-published-result.png",
      fullPage: true,
    });
  } finally {
    await context.close();
  }
});

test("Nearby search applies GPS radius, excludes far products, clears filter and handles denied GPS", async ({
  browser,
}) => {
  const near = await createAuction("Nearby"),
    far = await createAuction("Far away", {
      location: { label: "E2E Hanoi", latitude: 21.03, longitude: 105.85 },
    });
  const context = await browser.newContext({
    permissions: ["geolocation"],
    geolocation: { latitude: 10.77, longitude: 106.69 },
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  try {
    await page.route("**/api/locations/reverse?*", (route) =>
      route.fulfill({
        json: {
          success: true,
          data: {
            label: "Phường Bến Thành, TP. Hồ Chí Minh",
            provider: "geoapify",
            latitude: 10.77,
            longitude: 106.69,
          },
        },
      }),
    );
    await page.goto("/");
    await page.getByLabel("Tìm sản phẩm", { exact: true }).fill("E2E");
    await expect(page.getByLabel("Tìm quanh vị trí", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Dùng vị trí hiện tại", exact: true }).click();
    await expect(page.locator(".location-selected")).toBeVisible();
    await expect(page.locator(".location-picker")).toContainText("Powered by Geoapify");
    const applied = page.waitForResponse(
      (r) => r.url().includes("/api/auctions?") && r.url().includes("radiusKm=10"),
    );
    await page.getByRole("button", { name: "Lọc quanh vị trí này", exact: true }).click();
    await applied;
    await page.getByLabel("Sắp xếp phiên đấu giá").selectOption("nearest");
    await expect(page.locator(".lot-grid")).toContainText(near.name || "Nearby");
    await expect(page.locator(".lot-grid")).not.toContainText(far.name || "Far away");
    await expect(page.locator(".lot-location").first()).toContainText("km");
    await expect(page.locator(".approval-mark")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole("button", { name: "Xóa lọc vị trí", exact: true }).click();
    await page.getByLabel("Tìm sản phẩm", { exact: true }).fill("E2E Far away " + tag);
    await expect(page.locator(".lot-grid")).toContainText("Far away");
    await context.clearPermissions();
    await page.evaluate(() => {
      navigator.geolocation.getCurrentPosition = (_, error) => error({ code: 1 });
    });
    await page.getByRole("button", { name: "Dùng vị trí hiện tại", exact: true }).click();
    await expect(page.locator(".location-picker [role=alert]")).toBeVisible();
    await page.route("**/api/locations/search?*", (route) =>
      route.fulfill({
        json: {
          success: true,
          data: [
            { id: "test", label: "Địa điểm HCM kiểm thử", latitude: 10.77, longitude: 106.69 },
          ],
        },
      }),
    );
    await page.getByLabel("Tìm quanh vị trí", { exact: true }).fill("HCM");
    await page.getByRole("button", { name: "Tìm địa điểm", exact: true }).click();
    await page.getByRole("button", { name: "Địa điểm HCM kiểm thử", exact: true }).click();
    await expect(page.locator(".location-selected")).toContainText("Địa điểm HCM kiểm thử");
  } finally {
    await context.close();
  }
});

test("GPS address fallback and late responses preserve the chosen location", async ({
  browser,
}) => {
  const context = await browser.newContext({
    permissions: ["geolocation"],
    geolocation: { latitude: 10.77, longitude: 106.69 },
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  try {
    await page.route("**/api/locations/reverse?*", (route) =>
      route.fulfill({
        status: 503,
        json: { success: false, error: "Address service unavailable" },
      }),
    );
    await page.goto("/");
    await expect(page.getByLabel("Tìm quanh vị trí", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Dùng vị trí hiện tại", exact: true }).click();
    await expect(page.locator(".location-selected")).toContainText("Khu vực vị trí hiện tại");
    await expect(page.locator(".location-selected")).not.toContainText("10.77");
    await expect(
      page.getByRole("button", { name: "Lọc quanh vị trí này", exact: true }),
    ).toBeEnabled();
    await expect(page.locator(".location-picker [role=alert]")).toContainText(
      "chưa tra được tên địa chỉ",
    );
    await page.unroute("**/api/locations/reverse?*");
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    await page.route("**/api/locations/reverse?*", async (route) => {
      await gate;
      await route.fulfill({ json: { success: true, data: { label: "Địa chỉ trả chậm" } } });
    });
    const request = page.waitForRequest((r) => r.url().includes("/api/locations/reverse?"));
    await page.getByRole("button", { name: "Dùng vị trí hiện tại", exact: true }).click();
    await request;
    await page.getByLabel("Tìm quanh vị trí", { exact: true }).fill("Hà Nội");
    const response = page.waitForResponse((r) => r.url().includes("/api/locations/reverse?"));
    release();
    await response;
    await expect(page.locator(".location-selected")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Lọc quanh vị trí này", exact: true }),
    ).toBeDisabled();
    const bounds = await page
      .locator(".nearby-filter")
      .evaluate((e) =>
        [...e.querySelectorAll("*")].every(
          (child) => child.getBoundingClientRect().right <= innerWidth,
        ),
      );
    expect(bounds).toBe(true);
  } finally {
    await context.close();
  }
});

test("Top-up forms format VND, preserve raw API amount and stay within mobile layout", async ({
  browser,
}) => {
  const { context, page } = await contextFor(browser, buyerA);
  const requests = [];
  const fake = {
    id: randomUUID(),
    amount: "1000000",
    status: "PENDING",
    created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 900000).toISOString(),
    checkout_url: "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html",
  };
  try {
    await page.route("**/api/wallet/payment-methods", (route) =>
      route.fulfill({
        json: {
          success: true,
          data: {
            demo: { enabled: true },
            vnpay: { enabled: true, minimum: "5000", maximum: "100000000" },
          },
        },
      }),
    );
    await page.route("**/api/wallet/topups/online", (route) => {
      if (route.request().method() === "POST") {
        requests.push(route.request().postDataJSON());
        return route.fulfill({ status: 201, json: { success: true, data: fake } });
      }
      return route.fulfill({ json: { success: true, data: requests.length ? [fake] : [] } });
    });
    await page.goto("/profile?tab=wallet");
    await page.getByRole("button", { name: "Nạp qua VNPAY", exact: true }).click();
    const input = page.getByLabel("Số tiền nạp online (VND)", { exact: true });
    await expect(input).toHaveValue("100.000");
    await input.fill("1250000");
    await expect(input).toHaveValue("1.250.000");
    await input.fill("4.000");
    await page.getByRole("button", { name: "Tạo yêu cầu thanh toán", exact: true }).click();
    expect(requests).toHaveLength(0);
    expect(await input.evaluate((e) => e.validity.valid)).toBe(false);
    await page.getByRole("button", { name: "1.000.000 ₫", exact: true }).click();
    await expect(input).toHaveValue("1.000.000");
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.locator(".wallet-topup-form").evaluate((e) =>
        [...e.querySelectorAll("input,button,.wallet-topup-total")].every((n) => {
          const r = n.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth;
        }),
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "Tạo yêu cầu thanh toán", exact: true }).click();
    await expect(
      page.getByRole("dialog", { name: "Chi tiết nạp tiền", exact: true }),
    ).toBeVisible();
    expect(requests).toHaveLength(1);
    expect(requests[0].amount).toBe("1000000");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Nạp tiền demo", exact: true }).click();
    await expect(page.getByLabel("Số tiền (VND)", { exact: true })).toHaveValue("1.000.000");
    await page.getByLabel("Số tiền (VND)", { exact: true }).fill("100000001");
    expect(
      await page.getByLabel("Số tiền (VND)", { exact: true }).evaluate((e) => e.validity.valid),
    ).toBe(false);
    await page.getByLabel("Số tiền (VND)", { exact: true }).fill("");
    await expect(
      page.getByRole("button", { name: "Xác nhận nạp demo", exact: true }),
    ).toBeDisabled();
    await page.keyboard.press("Escape");
    expect(
      await page.locator(".wallet-payment-heading").evaluate((e) => {
        const r = e.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth;
      }),
    ).toBe(true);
  } finally {
    await context.close();
  }
});

test("Login persists across tabs and logout clears all tabs without restoring a legacy session", async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const first = await context.newPage(),
    second = await context.newPage();
  try {
    await first.goto("/login");
    await second.goto("/");
    await first.getByLabel("Email", { exact: true }).fill(buyerA.user.email);
    await first.getByLabel("Mật khẩu", { exact: true }).fill("BrowserTest123!");
    await first
      .getByRole("dialog")
      .getByRole("button", { name: "Đăng nhập", exact: true })
      .last()
      .click();
    await expect(first.getByRole("button", { name: "Mở tài khoản", exact: true })).toBeVisible();
    await expect(second.getByRole("button", { name: "Mở tài khoản", exact: true })).toBeVisible();
    const third = await context.newPage();
    await third.goto("/profile?tab=wallet");
    await expect(
      third.getByRole("heading", { name: "Nạp qua cổng thanh toán", exact: true }),
    ).toBeVisible();
    await third.reload();
    await expect(
      third.getByRole("heading", { name: "Nạp qua cổng thanh toán", exact: true }),
    ).toBeVisible();
    await second.evaluate(
      (value) => sessionStorage.setItem("auction-session", JSON.stringify(value)),
      buyerA,
    );
    await first.goto("/profile");
    await first.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await expect(second.getByRole("button", { name: "Đăng nhập", exact: true })).toBeVisible();
    await expect(
      third.getByRole("dialog", { name: "Chào mừng trở lại.", exact: true }),
    ).toBeVisible();
    await second.reload();
    await expect(second.getByRole("button", { name: "Đăng nhập", exact: true })).toBeVisible();
    expect(await second.evaluate(() => localStorage.getItem("auction-session"))).toBeNull();
    expect(await second.evaluate(() => sessionStorage.getItem("auction-session"))).toBeNull();
  } finally {
    await context.close();
  }
});

test("A delayed 401 for an old token does not clear a newer shared login", async ({ browser }) => {
  const { context, page } = await contextFor(browser, buyerA);
  try {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Mở tài khoản", exact: true })).toBeVisible();
    await page.evaluate(async () => {
      const { getSession, saveSession } = await import("/src/shared/auth/session.js");
      const previous = getSession();
      saveSession({ ...previous, token: "newer-session-test" });
      window.dispatchEvent(
        new CustomEvent("auction:session-expired", { detail: { token: previous.token } }),
      );
    });
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem("auction-session")).token),
    ).toBe("newer-session-test");
    await expect(page.getByRole("button", { name: "Mở tài khoản", exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});

/** Bảo vệ các nút từng bị cắt khỏi khung và thông tin giá từng chồng lên nhau trên mobile. */
test("Responsive detail and admin actions remain visible at mobile, tablet and desktop widths", async ({
  browser,
}) => {
  const view = await contextFor(browser, admin);
  try {
    for (const width of [360, 390, 768, 1440]) {
      await view.page.setViewportSize({ width, height: 1000 });
      for (const [tab, label] of [
        ["results", "Xuất CSV"],
        ["topups", "Cập nhật"],
      ]) {
        await view.page.goto("/profile?tab=" + tab);
        const panel = view.page.locator(".found-dashboard-content .found-panel").first();
        const action = panel.getByRole("button", { name: label, exact: true });
        await expect(action).toBeVisible();
        const parent = await panel.boundingBox(),
          button = await action.boundingBox();
        expect(button.x).toBeGreaterThanOrEqual(parent.x);
        expect(button.x + button.width).toBeLessThanOrEqual(parent.x + parent.width + 1);
        const active = view.page.locator('.found-dashboard-nav [aria-current="page"]');
        const nav = await view.page
            .getByRole("navigation", { name: "Quản lý tài khoản" })
            .boundingBox(),
          item = await active.boundingBox();
        expect(item.x).toBeGreaterThanOrEqual(nav.x - 1);
        expect(item.x + item.width).toBeLessThanOrEqual(nav.x + nav.width + 1);
      }
      await view.page.goto("/product/" + realtimeAuction.id);
      const price = view.page.locator(".product-bid-price > strong"),
        hint = view.page.locator(".product-bid-price > small");
      await expect(price).toBeVisible();
      const p = await price.boundingBox(),
        h = await hint.boundingBox();
      expect(h.y).toBeGreaterThanOrEqual(p.y + p.height - 1);
    }
    await view.page.getByRole("button", { name: "Phóng to ảnh sản phẩm", exact: true }).click();
    await expect(view.page.getByRole("dialog", { name: "Ảnh sản phẩm" })).toBeVisible();
    await view.page.keyboard.press("Escape");
    await expect(view.page.getByRole("dialog")).toHaveCount(0);
  } finally {
    await view.context.close();
  }
});

/** Bước giá neo vào giá khởi điểm, không vào số tròn; định dạng VND không được đổi payload. */
test("Formatted bid input rejects off-step amounts and submits the original integer VND", async ({
  browser,
}) => {
  const lot = await createAuction("VND step", { price: "105000", step: "10000" });
  const rules = await api("auctions/rules");
  await api(
    "auctions/" + lot.id + "/join",
    { acceptRules: true, rulesVersion: rules.version },
    buyerA.token,
  );
  const view = await contextFor(browser, buyerA);
  try {
    await view.page.goto("/product/" + lot.id);
    await view.page.getByRole("button", { name: "Trả giá ngay", exact: true }).click();
    const input = view.page.getByLabel("Giá bạn muốn trả (VND)", { exact: true });
    await input.fill("110000");
    await expect(input).toHaveValue("110.000");
    expect(await input.evaluate((el) => el.checkValidity())).toBe(false);
    await input.fill("115000");
    await expect(input).toHaveValue("115.000");
    expect(await input.evaluate((el) => el.checkValidity())).toBe(true);
    const response = view.page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/auctions/" + lot.id + "/bids") && r.request().method() === "POST",
    );
    await view.page.getByRole("button", { name: "Xác nhận trả giá", exact: true }).click();
    const accepted = await response;
    expect(accepted.request().postDataJSON().amount).toBe("115000");
    expect(accepted.status()).toBe(201);
    await expect(view.page.getByTestId("current-price")).toContainText("115.000");
  } finally {
    await view.context.close();
  }
});

/** Người bán sửa đủ dữ liệu/ảnh và duyệt lại qua chính UI; cọc mới khóa đường sửa. */
test("Seller resubmits a rejected listing and admin finds it through server filters", async ({
  browser,
}) => {
  const lot = await createAuction("Resubmit", {
    start: Date.now() + 3600000,
    end: Date.now() + 7200000,
  });
  const db = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await db.query("UPDATE auctions SET approval_status='PENDING' WHERE id=$1", [lot.id]);
    await db.query(
      "INSERT INTO product_images(id,product_id,image_url,sort_order) VALUES(gen_random_uuid(),$1,$2,1)",
      [lot.product_id, ui + "/src/assets/hero.png?second=1"],
    );
  } finally {
    await db.end();
  }
  await api(
    "admin/auctions/" + lot.id + "/review",
    { status: "REJECTED", reason: "Cần bổ sung mô tả" },
    admin.token,
  );
  const selling = await contextFor(browser, seller),
    moderating = await contextFor(browser, admin);
  try {
    await selling.page.goto("/profile?tab=selling");
    await selling.page
      .locator(".found-item-row")
      .filter({ hasText: lot.name || "E2E Resubmit" })
      .getByRole("link", { name: "Sửa & gửi duyệt lại", exact: true })
      .click();
    await expect(selling.page.getByLabel("Tên sản phẩm", { exact: true })).toHaveValue(
      "E2E Resubmit " + tag,
    );
    const updated = "E2E Resubmitted " + tag;
    await selling.page.getByLabel("Tên sản phẩm", { exact: true }).fill(updated);
    await selling.page
      .getByLabel("Mô tả chi tiết", { exact: true })
      .fill("Mô tả mới đầy đủ sau khi quản trị viên từ chối.");
    await selling.page.getByRole("button", { name: "Xem lại phiên đấu giá", exact: true }).click();
    const response = selling.page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/auctions/" + lot.id + "/listing") &&
        r.request().method() === "PATCH",
    );
    await selling.page
      .getByRole("button", { name: "Gửi duyệt phiên đấu giá", exact: true })
      .click();
    const saved = await response;
    expect(saved.status()).toBe(200);
    expect(saved.request().postDataJSON().images).toHaveLength(2);
    await expect(selling.page.getByRole("heading", { name: updated, exact: true })).toBeVisible();
    await expect(selling.page.locator(".found-live-heading")).toContainText("Chờ duyệt");
    await moderating.page.goto("/profile?tab=admin");
    const panel = moderating.page.locator(".found-panel").filter({
      has: moderating.page.getByRole("heading", { name: "Duyệt sản phẩm & phiên", exact: true }),
    });
    await panel.getByLabel("Tìm phiên/người bán", { exact: true }).fill(updated);
    await panel.getByRole("button", { name: "Lọc danh sách", exact: true }).click();
    const row = panel.locator(".found-moderation-row").filter({ hasText: updated });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Xét duyệt", exact: true }).click();
    await moderating.page
      .getByLabel("Ghi chú / lý do", { exact: true })
      .fill("Đã bổ sung đủ thông tin");
    await moderating.page.getByRole("button", { name: "Lưu kết quả duyệt", exact: true }).click();
    await expect(moderating.page.getByRole("dialog")).toHaveCount(0);
    const rules = await api("auctions/rules");
    await api(
      "auctions/" + lot.id + "/join",
      { acceptRules: true, rulesVersion: rules.version },
      buyerA.token,
    );
    await selling.page.goto("/product/" + lot.id);
    await expect(
      selling.page.getByRole("link", { name: "Sửa & gửi duyệt lại", exact: true }),
    ).toHaveCount(0);
  } finally {
    await selling.context.close();
    await moderating.context.close();
  }
});

/** Theo dõi đơn đã trả tới khi nhận hàng; hai bên chỉ thao tác đúng phần được giao. */
test("Paid order moves through address, shipping and receipt with a visible delivery history", async ({
  browser,
}) => {
  const lot = await createAuction("Delivery UI");
  const rules = await api("auctions/rules");
  await api(
    "auctions/" + lot.id + "/join",
    { acceptRules: true, rulesVersion: rules.version },
    buyerA.token,
  );
  await api(
    "auctions/" + lot.id + "/bids",
    { amount: "100000", requestKey: randomUUID() },
    buyerA.token,
  );
  const db = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await db.query("UPDATE auctions SET end_time=now()-interval '1 second' WHERE id=$1", [lot.id]);
  } finally {
    await db.end();
  }
  await api("auctions/" + lot.id + "/result", undefined, buyerA.token);
  const order = (await api("orders", undefined, buyerA.token)).find((o) => o.auction_id === lot.id);
  const paymentToken = randomBytes(32).toString("hex");
  const paymentDb = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await paymentDb.query(
      "INSERT INTO order_payment_confirmations(order_id,user_id,token_hash,email,amount,expires_at,sent_at,verified_at) SELECT id,buyer_id,$2,$3,total_amount,now()+interval '10 minutes',now(),now() FROM orders WHERE id=$1",
      [order.id, createHash("sha256").update(paymentToken).digest("hex"), buyerA.user.email],
    );
  } finally {
    await paymentDb.end();
  }
  const sellerBeforePay = await api("wallet", undefined, seller.token);
  await api("orders/" + order.id + "/pay", { token: paymentToken }, buyerA.token);
  const sellerAfterPay = await api("wallet", undefined, seller.token);
  expect(sellerAfterPay.balance).toBe(sellerBeforePay.balance);
  expect(Number(sellerAfterPay.sales_pending)).toBeGreaterThanOrEqual(
    Number(order.seller_net_amount),
  );
  const buying = await contextFor(browser, buyerA),
    selling = await contextFor(browser, seller);
  try {
    await buying.page.goto("/profile?tab=orders");
    await buying.page
      .locator(".found-order-card")
      .filter({ hasText: "E2E Delivery UI " + tag })
      .getByRole("button", { name: "Chi tiết giao nhận", exact: true })
      .click();
    await buying.page.getByLabel("Tên người nhận", { exact: true }).fill("Người nhận E2E");
    await buying.page.getByLabel("Số điện thoại nhận hàng", { exact: true }).fill("0901234567");
    await buying.page
      .getByLabel("Địa chỉ nhận hàng", { exact: true })
      .fill("Địa chỉ giao nhận kiểm thử tại HCM");
    await buying.page.getByRole("button", { name: "Lưu thông tin nhận hàng", exact: true }).click();
    await expect(buying.page.getByRole("dialog").locator(".found-badge").first()).toContainText(
      "Sẵn sàng giao",
    );
    await selling.page.goto("/profile?tab=orders");
    await selling.page
      .locator(".found-order-card")
      .filter({ hasText: "E2E Delivery UI " + tag })
      .getByRole("button", { name: "Chi tiết giao nhận", exact: true })
      .click();
    await expect(selling.page.getByRole("dialog")).toContainText("0901234567");
    await selling.page
      .getByLabel("Đơn vị / cách giao hàng", { exact: true })
      .fill("Giao trực tiếp");
    await selling.page.getByLabel("Mã vận đơn (nếu có)", { exact: true }).fill("E2E-001");
    await selling.page.getByRole("button", { name: "Xác nhận đã gửi hàng", exact: true }).click();
    await expect(selling.page.getByRole("dialog").locator(".found-badge").first()).toContainText(
      "Đang giao",
    );
    await buying.page.getByRole("button", { name: "Làm mới giao nhận", exact: true }).click();
    await buying.page.getByRole("button", { name: "Tôi đã nhận hàng", exact: true }).click();
    await expect(buying.page.getByRole("dialog").locator(".found-badge").first()).toContainText(
      "Đã nhận hàng",
    );
    await expect(buying.page.locator(".delivery-history li")).toHaveCount(3);
    await buying.page.getByRole("button", { name: "Đóng hộp thoại", exact: true }).click();
    await buying.page.goto("/profile?tab=account");
    const checkbox = buying.page.getByRole("checkbox", {
      name: "Nhắc lịch phiên đã lưu hoặc đã đặt cọc",
      exact: true,
    });
    await checkbox.uncheck();
    await buying.page.getByRole("button", { name: "Lưu thông tin", exact: true }).click();
    await expect(checkbox).not.toBeChecked();
    expect((await api("auth/me", undefined, buyerA.token)).remindersEnabled).toBe(false);
    await expect
      .poll(async () => Number((await api("wallet", undefined, seller.token)).balance))
      .toBe(Number(sellerBeforePay.balance) + Number(order.seller_net_amount));
  } finally {
    await buying.context.close();
    await selling.context.close();
  }
});

/** Phản hồi 429 từ BE phải vô hiệu hóa gửi lại và hiển thị thời gian chờ, không báo sai mật khẩu. */
test("Login rate limit displays server retry time and enables retry after the countdown", async ({
  browser,
}) => {
  const context = await browser.newContext(),
    page = await context.newPage();
  try {
    await page.route("**/api/auth/login", (route) =>
      route.fulfill({
        status: 429,
        headers: { "Retry-After": "2" },
        json: { success: false, error: "Vui lòng chờ trước khi thử lại.", retryAfterSeconds: 2 },
      }),
    );
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill("rate-limit@test.invalid");
    await page.getByLabel("Mật khẩu", { exact: true }).fill("BrowserTest123!");
    const button = page.getByRole("dialog").getByRole("button", { name: "Đăng nhập", exact: true });
    await button.click();
    await expect(button).toBeDisabled();
    await expect(page.getByRole("dialog")).toContainText("giây trước khi thử lại");
    await expect(button).toBeEnabled({ timeout: 5000 });
  } finally {
    await context.close();
  }
});

/** Mock Google transport only: no real email is sent during automated browser checks. */
test("Account sends an email link, waits for verification and preserves admin approval", async ({
  browser,
}) => {
  const verificationAccount = await register("Verification");
  const view = await contextFor(browser, verificationAccount);
  const email = verificationAccount.user.email,
    uid = "firebase-browser-test";
  let verified = false,
    sends = 0,
    syncs = 0;
  const original = await api("auth/me", undefined, verificationAccount.token);
  const jwt = () => {
    const now = Math.floor(Date.now() / 1000);
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
    return (
      encode({ alg: "RS256", kid: "browser-test" }) +
      "." +
      encode({
        sub: uid,
        user_id: uid,
        email,
        email_verified: verified,
        auth_time: now,
        iat: now,
        exp: now + 3600,
        aud: "do-an-dau-gia",
        iss: "https://securetoken.google.com/do-an-dau-gia",
        firebase: { sign_in_provider: "password", identities: { email: [email] } },
      }) +
      ".browser-test-signature"
    );
  };
  try {
    await view.page.route("https://identitytoolkit.googleapis.com/**", async (route) => {
      if (route.request().method() === "OPTIONS")
        return route.fulfill({
          status: 204,
          headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" },
        });
      const url = route.request().url();
      const json = url.includes("accounts:lookup")
        ? {
            users: [
              {
                localId: uid,
                email,
                emailVerified: verified,
                providerUserInfo: [{ providerId: "password", email }],
              },
            ],
          }
        : url.includes("accounts:sendOobCode")
          ? (sends++, { email })
          : {
              localId: uid,
              email,
              idToken: jwt(),
              refreshToken: "browser-refresh",
              expiresIn: "3600",
            };
      await route.fulfill({ json, headers: { "Access-Control-Allow-Origin": "*" } });
    });
    await view.page.route("https://securetoken.googleapis.com/**", (route) =>
      route.fulfill({
        json: {
          id_token: jwt(),
          access_token: jwt(),
          refresh_token: "browser-refresh",
          expires_in: "3600",
          user_id: uid,
          project_id: "do-an-dau-gia",
        },
        headers: { "Access-Control-Allow-Origin": "*" },
      }),
    );
    // Token signature/ownership are tested separately on BE with signed local keys.
    await view.page.route("**/api/auth/email/sync", (route) => {
      syncs++;
      return route.fulfill({
        json: {
          success: true,
          data: {
            ...original,
            emailVerified: verified,
            emailVerifiedAt: verified ? new Date().toISOString() : null,
          },
        },
      });
    });
    await view.page.goto("/profile?tab=account");
    await expect(
      view.page.getByRole("heading", { name: "Xác thực email", exact: true }),
    ).toBeVisible();
    const input = view.page.getByLabel("Mật khẩu hiện tại để xác thực email");
    await input.fill("BrowserTest123!");
    await view.page.getByRole("button", { name: "Gửi email xác thực", exact: true }).click();
    await expect
      .poll(async () => ({
        sends,
        error: await view.page
          .locator(".found-email-verification [role=alert]")
          .textContent({ timeout: 100 })
          .catch(() => ""),
      }))
      .toEqual({ sends: 1, error: "" });
    await expect(view.page.getByRole("button", { name: /Gửi lại sau/ })).toBeDisabled();
    await view.page
      .getByRole("button", { name: "Tôi đã bấm link, kiểm tra lại", exact: true })
      .click();
    await expect(view.page.getByRole("alert")).toContainText("Email chưa được xác thực");
    verified = true;
    await view.page
      .getByRole("button", { name: "Tôi đã bấm link, kiểm tra lại", exact: true })
      .click();
    await expect(view.page.locator(".found-email-verification")).toContainText(
      "Email đã được xác thực",
    );
    expect(syncs).toBeGreaterThanOrEqual(3);
    const stored = await view.page.evaluate(
      () => JSON.parse(localStorage.getItem("auction-session")).user,
    );
    expect(stored.emailVerified).toBe(true);
    expect(stored.verified).toBe(original.verified);
    await view.page.setViewportSize({ width: 390, height: 844 });
    expect(await view.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    await view.context.close();
  }
});

test("Forgot password and reset forms use email links, validate confirmation and clear the old local session", async ({
  browser,
}) => {
  const view = await contextFor(browser, buyerA);
  let requests = 0;
  try {
    await view.page.route("**/api/auth/password/forgot", (route) =>
      route.fulfill({
        json: {
          success: true,
          data: {
            message:
              "Nếu email thuộc tài khoản đang hoạt động, bạn sẽ nhận được liên kết đặt lại mật khẩu.",
            retryAfterSeconds: 60,
          },
        },
      }),
    );
    await view.page.goto("/login");
    await view.page.getByRole("link", { name: "Quên mật khẩu?", exact: true }).click();
    await expect(
      view.page.getByRole("heading", { name: "Quên mật khẩu.", exact: true }),
    ).toBeVisible();
    await view.page.getByLabel("Email khôi phục").fill(buyerA.user.email);
    await view.page
      .getByRole("button", { name: "Gửi email đặt lại mật khẩu", exact: true })
      .click();
    await expect(view.page.locator(".found-recovery-page")).toContainText(
      "Nếu email thuộc tài khoản",
    );
    await expect(view.page.getByRole("button", { name: /Gửi lại sau/ })).toBeDisabled();
    await view.page.route("**/api/auth/password/reset", async (route) => {
      requests++;
      const input = route.request().postDataJSON();
      expect(input.oobCode).toBe("browser-reset-code");
      expect(input.newPassword).toBe("UpdatedBrowser123!");
      await route.fulfill({
        json: {
          success: true,
          data: {
            ok: true,
            userId: buyerA.user.id,
            message: "Mật khẩu đã được đặt lại. Vui lòng đăng nhập bằng mật khẩu mới.",
          },
        },
      });
    });
    await view.page.goto("/reset-password?mode=resetPassword&oobCode=browser-reset-code");
    await view.page.getByLabel("Mật khẩu mới", { exact: true }).fill("UpdatedBrowser123!");
    await view.page
      .getByLabel("Nhập lại mật khẩu mới", { exact: true })
      .fill("DifferentPassword123!");
    await view.page.getByRole("button", { name: "Lưu mật khẩu mới", exact: true }).click();
    await expect(view.page.getByRole("alert")).toContainText("Hai mật khẩu chưa khớp");
    expect(requests).toBe(0);
    await view.page.getByLabel("Nhập lại mật khẩu mới", { exact: true }).fill("UpdatedBrowser123!");
    await view.page.getByRole("button", { name: "Lưu mật khẩu mới", exact: true }).click();
    await expect(view.page.locator(".found-recovery-page")).toContainText(
      "Mật khẩu đã được đặt lại",
    );
    expect(requests).toBe(1);
    expect(await view.page.evaluate(() => localStorage.getItem("auction-session"))).toBeNull();
    expect(view.page.url()).not.toContain("oobCode");
    await view.page.setViewportSize({ width: 390, height: 844 });
    expect(await view.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    await view.context.close();
  }
});

test("Unverified email shows a clear gate for listing and payment while account verification remains available", async ({
  browser,
}) => {
  const view = await contextFor(browser, buyerA);
  try {
    const user = {
      ...(await api("auth/me", undefined, buyerA.token)),
      emailVerified: false,
      emailVerifiedAt: null,
    };
    await view.page.route("**/api/auth/me", (route) =>
      route.fulfill({ json: { success: true, data: user } }),
    );
    await view.page.goto("/create-auction");
    await expect(view.page.getByText("Cần xác thực email", { exact: true })).toBeVisible();
    await expect(
      view.page.getByRole("link", { name: "Xác thực email ngay", exact: true }),
    ).toHaveAttribute("href", "/profile?tab=account");
    await expect(view.page.getByLabel("Tên sản phẩm", { exact: true })).toHaveCount(0);
    await view.page.getByRole("link", { name: "Xác thực email ngay", exact: true }).click();
    await expect(
      view.page.getByRole("heading", { name: "Xác thực email", exact: true }),
    ).toBeVisible();
    await view.page.route("**/api/orders", (route) =>
      route.fulfill({
        json: {
          success: true,
          data: [
            {
              id: "gate-order",
              auction_id: realtimeAuction.id,
              name: "Gated payment",
              buyer_id: buyerA.user.id,
              seller_id: seller.user.id,
              status: "PENDING_PAYMENT",
              total_amount: "100000",
              deposit_amount: "10000",
              deposit_status: "HELD",
              payment_deadline: new Date(Date.now() + 600000).toISOString(),
            },
          ],
        },
      }),
    );
    await view.page.goto("/profile?tab=orders");
    await expect(view.page.getByText("Cần xác thực email", { exact: true })).toBeVisible();
    await expect(view.page.getByRole("button", { name: /Thanh toán phần còn lại/ })).toBeDisabled();
  } finally {
    await view.context.close();
  }
});

test("Firebase verifyEmail links stay supported by the shared action page", async ({ page }) => {
  await page.route("https://identitytoolkit.googleapis.com/**", (route) =>
    route.fulfill({
      json: { email: "verification@test.invalid" },
      headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" },
    }),
  );
  await page.goto("/reset-password?mode=verifyEmail&oobCode=browser-email-code");
  await page.getByRole("button", { name: "Xác nhận email", exact: true }).click();
  await expect(page.locator(".found-recovery-page")).toContainText("Đã xác nhận link email");
  await expect(page.getByRole("heading", { name: "Xác nhận email.", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Về tài khoản", exact: true })).toHaveAttribute(
    "href",
    "/profile?tab=account",
  );
  expect(page.url()).not.toContain("oobCode");
});

test("Signup waits for email before login, then waits for administrator approval", async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } }),
    page = await context.newPage();
  const email = "signup-" + Date.now() + "@test.invalid",
    uid = "signup-browser-uid";
  let verified = false,
    sent = 0,
    created;
  const token = () => {
    const now = Math.floor(Date.now() / 1000),
      encode = (x) => Buffer.from(JSON.stringify(x)).toString("base64url");
    return (
      encode({ alg: "RS256", kid: "browser" }) +
      "." +
      encode({
        sub: uid,
        user_id: uid,
        email,
        email_verified: verified,
        iat: now,
        exp: now + 3600,
        auth_time: now,
        aud: "do-an-dau-gia",
        iss: "https://securetoken.google.com/do-an-dau-gia",
        firebase: { sign_in_provider: "password" },
      }) +
      ".signature"
    );
  };
  try {
    await page.route("https://identitytoolkit.googleapis.com/**", (route) => {
      const url = route.request().url();
      const json = url.includes("accounts:lookup")
        ? {
            users: [
              {
                localId: uid,
                email,
                emailVerified: verified,
                providerUserInfo: [{ providerId: "password", email }],
              },
            ],
          }
        : url.includes("accounts:sendOobCode")
          ? (sent++, { email })
          : {
              localId: uid,
              email,
              idToken: token(),
              refreshToken: "signup-refresh",
              expiresIn: "3600",
            };
      return route.fulfill({
        json,
        headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" },
      });
    });
    await page.route("https://securetoken.googleapis.com/**", (route) =>
      route.fulfill({
        json: {
          id_token: token(),
          access_token: token(),
          refresh_token: "signup-refresh",
          expires_in: "3600",
          user_id: uid,
          project_id: "do-an-dau-gia",
        },
        headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" },
      }),
    );
    await page.route("**/api/auth/email/pending/sync", async (route) => {
      // BE token signature/ticket consumption are verified in local-key integration tests.
      const db = new Pool({ connectionString: process.env.DATABASE_URL });
      try {
        if (verified)
          await db.query("UPDATE users SET email_verified_at=now() WHERE id=$1", [created.user.id]);
      } finally {
        await db.end();
      }
      await route.fulfill({
        json: {
          success: true,
          data: {
            ...created.user,
            emailVerified: verified,
            emailVerifiedAt: verified ? new Date().toISOString() : null,
          },
        },
      });
    });
    await page.goto("/signup");
    await page.getByLabel("Họ và tên", { exact: true }).fill("Signup browser");
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Mật khẩu", { exact: true }).fill("SignupBrowser123!");
    const registration = page.waitForResponse(
      (r) => r.url().endsWith("/api/auth/register") && r.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Tạo tài khoản", exact: true }).click();
    created = (await (await registration).json()).data;
    users.push(created.user.id);
    expect(created.token).toBeUndefined();
    expect(created.emailVerificationRequired).toBe(true);
    await expect.poll(() => sent).toBe(1);
    expect(await page.evaluate(() => localStorage.getItem("auction-session"))).toBeNull();
    await page.getByRole("button", { name: "Tôi đã bấm link, kiểm tra lại", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Email chưa được xác thực");
    verified = true;
    await page.getByRole("button", { name: "Tôi đã bấm link, kiểm tra lại", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Tiếp tục đăng nhập", exact: true }),
    ).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("auction-session"))).toBeNull();
    await page.getByRole("button", { name: "Tiếp tục đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(/profile[?]tab=account/);
    await expect(
      page.getByText("Bước 2: Chờ quản trị viên xác minh", { exact: true }),
    ).toBeVisible();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("auction-session")));
    expect(stored.user.emailVerified).toBe(true);
    expect(stored.user.verified).toBe(false);
    await page.goto("/create-auction");
    await expect(page.getByText("Đang chờ quản trị viên xác minh", { exact: true })).toBeVisible();
    await api("admin/users/" + created.user.id + "/verify", { verified: true }, admin.token);
    await page.evaluate(() => window.dispatchEvent(new Event("auction:notifications-changed")));
    await expect(page.getByLabel("Tên sản phẩm", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  } finally {
    await context.close();
  }
});

/** Mô phỏng thư Google, dùng DB/pay thật để chứng minh mở email chưa trừ tiền và API thiếu vé bị chặn. */
test("Payment requires a new email link, explicit verification and explicit confirmation", async ({
  browser,
}) => {
  const lot = await createAuction("Payment email UI");
  const rules = await api("auctions/rules");
  await api(
    "auctions/" + lot.id + "/join",
    { acceptRules: true, rulesVersion: rules.version },
    buyerA.token,
  );
  await api(
    "auctions/" + lot.id + "/bids",
    { amount: "100000", requestKey: randomUUID() },
    buyerA.token,
  );
  const db = new Pool({ connectionString: process.env.DATABASE_URL });
  const secret = randomBytes(32).toString("hex");
  let view;
  try {
    await db.query("UPDATE auctions SET end_time=now()-interval '1 second' WHERE id=$1", [lot.id]);
    await api("auctions/" + lot.id + "/result", undefined, buyerA.token);
    const order = (await api("orders", undefined, buyerA.token)).find(
      (o) => o.auction_id === lot.id,
    );
    await expect(api("orders/" + order.id + "/pay", {}, buyerA.token)).rejects.toThrow();
    view = await contextFor(browser, buyerA);
    await view.page.setViewportSize({ width: 390, height: 844 });
    await view.page.route("**/api/orders/" + order.id + "/payment-email", async (route) => {
      await db.query(
        "INSERT INTO order_payment_confirmations(order_id,user_id,token_hash,email,amount,expires_at,sent_at) SELECT id,buyer_id,$2,$3,total_amount,now()+interval '10 minutes',now() FROM orders WHERE id=$1",
        [order.id, createHash("sha256").update(secret).digest("hex"), buyerA.user.email],
      );
      await route.fulfill({
        json: {
          success: true,
          data: {
            email: buyerA.user.email,
            retryAfterSeconds: 60,
            expiresAt: new Date(Date.now() + 600000).toISOString(),
          },
        },
      });
    });
    await view.page.goto("/profile?tab=orders");
    await view.page
      .locator(".found-order-card")
      .filter({ hasText: "E2E Payment email UI " + tag })
      .getByRole("button", { name: /Thanh toán phần còn lại/ })
      .click();
    await view.page
      .getByRole("button", { name: "Gửi email xác nhận thanh toán", exact: true })
      .click();
    await expect(
      view.page.getByRole("status").filter({ hasText: "Hãy kiểm tra hộp thư" }),
    ).toBeVisible();
    const before = (
      await db.query("SELECT balance,locked FROM wallets WHERE user_id=$1", [buyerA.user.id])
    ).rows[0];
    const callback =
      "/payment-confirmation?orderId=" +
      order.id +
      "&token=" +
      secret +
      "&mode=signIn&oobCode=browser-email-code";
    await view.page.goto(callback);
    await expect(
      view.page.getByRole("heading", { name: "Xác nhận thanh toán", exact: true }),
    ).toBeVisible();
    await expect(
      view.page.getByRole("button", { name: "Xác nhận email của đơn này", exact: true }),
    ).toBeVisible();
    expect(
      (await db.query("SELECT balance,locked FROM wallets WHERE user_id=$1", [buyerA.user.id]))
        .rows[0],
    ).toEqual(before);
    await view.page.route("**/api/orders/" + order.id + "/payment-email/confirm", async (route) => {
      expect(route.request().postDataJSON()).toEqual({
        token: secret,
        oobCode: "browser-email-code",
      });
      await db.query("UPDATE order_payment_confirmations SET verified_at=now() WHERE order_id=$1", [
        order.id,
      ]);
      await route.fulfill({ json: { success: true, data: { emailVerified: true } } });
    });
    await view.page
      .getByRole("button", { name: "Xác nhận email của đơn này", exact: true })
      .click();
    await expect(
      view.page.getByRole("button", { name: "Xác nhận thanh toán", exact: true }),
    ).toBeVisible();
    expect(
      (await db.query("SELECT balance,locked FROM wallets WHERE user_id=$1", [buyerA.user.id]))
        .rows[0],
    ).toEqual(before);
    expect(
      await view.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await view.page.getByRole("button", { name: "Xác nhận thanh toán", exact: true }).click();
    await expect(
      view.page.locator(".found-notice[role=status]").filter({ hasText: "Thanh toán thành công." }),
    ).toBeVisible();
    expect(view.page.url()).not.toContain("token=");
    expect(
      (await db.query("SELECT count(*)::int AS n FROM payments WHERE order_id=$1", [order.id]))
        .rows[0].n,
    ).toBe(1);
  } finally {
    await view?.context.close();
    await db.end();
  }
});

/** Một sản phẩm đã duyệt thường không có tick; yêu cầu từ checkbox được admin xác minh riêng rồi lọc thấy. */
test("Quality request, separate admin verification and public quality filter control the blue badge", async ({
  browser,
}) => {
  const lot = await createAuction("Quality requested", {
    start: Date.now() + 1800000,
    qualityRequested: true,
  });
  const ordinary = await createAuction("Quality ordinary", { start: Date.now() + 1800000 });
  const selling = await contextFor(browser, seller),
    moderating = await contextFor(browser, admin),
    browsing = await contextFor(browser, buyerA);
  try {
    await selling.page.goto("/create-auction?edit=" + lot.id);
    const checkbox = selling.page.getByRole("checkbox", {
      name: "Sản phẩm chất lượng — yêu cầu admin xác minh",
      exact: true,
    });
    await expect(checkbox).toBeChecked();
    await checkbox.uncheck();
    await expect(checkbox).not.toBeChecked();
    await browsing.page.goto("/product/" + lot.id);
    await expect(browsing.page.locator(".product-main-image .approval-mark")).toHaveCount(0);
    await moderating.page.goto("/profile?tab=admin");
    await moderating.page
      .getByLabel("Tìm phiên/người bán", { exact: true })
      .fill("E2E Quality requested " + tag);
    await moderating.page
      .locator(".admin-list-filters")
      .filter({ has: moderating.page.getByLabel("Tìm phiên/người bán", { exact: true }) })
      .getByRole("button", { name: "Lọc danh sách", exact: true })
      .click();
    const row = moderating.page
      .locator(".found-moderation-row")
      .filter({ hasText: "E2E Quality requested " + tag });
    await row.getByRole("button", { name: "Xác minh sản phẩm chất lượng", exact: true }).click();
    await moderating.page
      .getByLabel("Ghi chú xác minh chất lượng", { exact: true })
      .fill("Đã kiểm tra tình trạng và mô tả sản phẩm trong kịch bản test.");
    await moderating.page
      .getByRole("button", { name: "Lưu kết quả chất lượng", exact: true })
      .click();
    await expect(moderating.page.getByRole("dialog")).toHaveCount(0);
    await expect.poll(async () => (await api("auctions/" + lot.id)).quality_verified).toBe(true);
    await browsing.page.reload();
    await expect(browsing.page.locator(".product-main-image .approval-mark")).toBeVisible();
    await browsing.page.goto("/product/" + ordinary.id);
    await expect(browsing.page.locator(".product-main-image .approval-mark")).toHaveCount(0);
    await browsing.page.goto("/");
    await browsing.page.getByLabel("Tìm sản phẩm", { exact: true }).fill("E2E Quality");
    await browsing.page
      .getByRole("checkbox", { name: "Chỉ sản phẩm chất lượng đã xác minh", exact: true })
      .check();
    await expect(browsing.page.locator(".lot-grid")).toContainText("Quality requested");
    await expect(browsing.page.locator(".lot-grid")).not.toContainText("Quality ordinary");
    await expect(browsing.page.locator(".lot-grid .approval-mark")).toHaveCount(1);
    await browsing.page.getByRole("button", { name: "Xóa tất cả bộ lọc", exact: true }).click();
    await expect(
      browsing.page.getByRole("checkbox", {
        name: "Chỉ sản phẩm chất lượng đã xác minh",
        exact: true,
      }),
    ).not.toBeChecked();
    await moderating.page.setViewportSize({ width: 390, height: 844 });
    expect(
      await moderating.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBe(true);
    await row.getByRole("button", { name: "Thu hồi chất lượng", exact: true }).click();
    await moderating.page
      .getByLabel("Ghi chú xác minh chất lượng", { exact: true })
      .fill("Thu hồi tick trong kịch bản kiểm thử.");
    await moderating.page
      .getByRole("button", { name: "Lưu kết quả chất lượng", exact: true })
      .click();
    await expect.poll(async () => (await api("auctions/" + lot.id)).quality_verified).toBe(false);
    await browsing.page.goto("/product/" + lot.id);
    await expect(browsing.page.locator(".product-main-image .approval-mark")).toHaveCount(0);
  } finally {
    await selling.context.close();
    await moderating.context.close();
    await browsing.context.close();
  }
});
