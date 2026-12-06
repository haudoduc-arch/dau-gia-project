/** Link Firebase chỉ được đọc từ origin hiện tại; không cho continueUrl ngoài site. */
import test from "node:test";
import assert from "node:assert/strict";
import { paymentLink } from "../../src/pages/payment-confirmation/link.js";
const origin = "https://auctionweb-ui.onrender.com",
  orderId = "11111111-1111-4111-8111-111111111111",
  token = "a".repeat(64);
const raw = "/payment-confirmation?orderId=" + orderId + "&token=" + token;
test("direct payment link keeps the exact order and inbox token", () =>
  assert.deepEqual(paymentLink(raw + "&oobCode=abc", origin), { orderId, token, oobCode: "abc" }));
test("shared Firebase action handler reads same-origin continueUrl and outer code", () =>
  assert.deepEqual(
    paymentLink(
      "/reset-password?mode=signIn&oobCode=xyz&continueUrl=" + encodeURIComponent(origin + raw),
      origin,
    ),
    { orderId, token, oobCode: "xyz" },
  ));
test("external, incomplete and unrelated continuation links fail closed", () => {
  assert.equal(paymentLink("https://evil.example" + raw, origin), null);
  assert.equal(
    paymentLink(
      "/reset-password?continueUrl=" + encodeURIComponent("https://evil.example" + raw),
      origin,
    ),
    null,
  );
  assert.equal(paymentLink("/profile?token=" + token, origin), null);
  assert.equal(paymentLink("/payment-confirmation?orderId=" + orderId, origin), null);
});
