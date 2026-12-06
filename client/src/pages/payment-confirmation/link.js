/** Đọc link trực tiếp hoặc continueUrl Firebase cùng origin; không chấp nhận chuyển hướng ngoài site. */
export function paymentLink(raw, origin) {
  try {
    const outer = new URL(raw, origin);
    const continuation = outer.searchParams.get("continueUrl");
    const inner = continuation ? new URL(continuation) : outer;
    if (
      outer.origin !== origin ||
      inner.origin !== origin ||
      inner.pathname !== "/payment-confirmation"
    )
      return null;
    const orderId = inner.searchParams.get("orderId") || "",
      token = inner.searchParams.get("token") || "";
    const oobCode = outer.searchParams.get("oobCode") || inner.searchParams.get("oobCode") || "";
    if (!/^[a-f0-9-]{36}$/.test(orderId) || !/^[a-f0-9]{64}$/.test(token)) return null;
    return { orderId, token, oobCode };
  } catch {
    return null;
  }
}
