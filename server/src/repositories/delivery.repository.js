/** Giao nhận có phân quyền, lịch sử và khóa đơn; không thay đổi thanh toán hoặc chuyển thêm tiền. */
import { pool, one, transaction, fail, notify } from "../config/database.js";

export async function findDelivery(id, user) {
  const order = await one(
    pool,
    "SELECT * FROM orders WHERE id=$1 AND (buyer_id=$2 OR seller_id=$2 OR $3)",
    [id, user.id, user.role === "ADMIN"],
  );
  if (!order) fail(404, "Không tìm thấy đơn hàng.");
  const events = (
    await pool.query(
      `SELECT e.id,e.status,e.note,e.created_at,u.full_name AS actor
    FROM order_delivery_events e JOIN users u ON u.id=e.actor_id WHERE e.order_id=$1 ORDER BY e.created_at,e.id`,
      [id],
    )
  ).rows;
  return { ...order, events };
}

/** Mỗi bước kiểm tra lại vai trò và trạng thái trong khóa; gọi lặp không tạo lịch sử/thông báo trùng. */
export async function updateDelivery(id, user, input) {
  return transaction(async (db) => {
    const o = await one(
      db,
      "SELECT * FROM orders WHERE id=$1 AND (buyer_id=$2 OR seller_id=$2) FOR UPDATE",
      [id, user.id],
    );
    if (!o) fail(404, "Không tìm thấy đơn hàng.");
    if (o.status !== "PAID") fail(409, "Chỉ cập nhật giao nhận sau khi thanh toán thành công.");
    let status, note, recipient;
    if (input.action === "ADDRESS") {
      if (user.id !== o.buyer_id) fail(403, "Chỉ người mua được cung cấp địa chỉ nhận hàng.");
      if (["SHIPPED", "DELIVERED"].includes(o.delivery_status))
        fail(409, "Đơn đã giao đi, không thể đổi địa chỉ.");
      if (
        o.recipient_name === input.recipientName &&
        o.recipient_phone === input.recipientPhone &&
        o.delivery_address === input.address
      )
        return o;
      status = "READY";
      note = "Người mua đã cập nhật thông tin nhận hàng.";
      recipient = o.seller_id;
      await db.query(
        "UPDATE orders SET recipient_name=$2,recipient_phone=$3,delivery_address=$4 WHERE id=$1",
        [id, input.recipientName, input.recipientPhone, input.address],
      );
    } else if (input.action === "SHIP") {
      if (user.id !== o.seller_id) fail(403, "Chỉ người bán được xác nhận giao hàng.");
      if (["SHIPPED", "DELIVERED"].includes(o.delivery_status)) {
        if (o.carrier === input.carrier && (o.tracking_code || "") === input.trackingCode) return o;
        fail(409, "Thông tin gửi hàng đã được xác nhận.");
      }
      if (o.delivery_status !== "READY") fail(409, "Cần thông tin nhận hàng trước khi giao.");
      status = "SHIPPED";
      note = `Đã giao qua ${input.carrier}${input.trackingCode ? " · " + input.trackingCode : ""}.`;
      recipient = o.buyer_id;
      await db.query("UPDATE orders SET carrier=$2,tracking_code=$3,shipped_at=now() WHERE id=$1", [
        id,
        input.carrier,
        input.trackingCode,
      ]);
    } else {
      if (user.id !== o.buyer_id) fail(403, "Chỉ người mua được xác nhận đã nhận hàng.");
      if (o.delivery_status === "DELIVERED") return o;
      if (o.delivery_status !== "SHIPPED") fail(409, "Người bán chưa xác nhận giao hàng.");
      status = "DELIVERED";
      note = "Người mua xác nhận đã nhận hàng.";
      recipient = o.seller_id;
      await db.query("UPDATE orders SET delivered_at=now() WHERE id=$1", [id]);
    }
    await db.query(
      "INSERT INTO order_delivery_events(order_id,actor_id,status,note) VALUES($1,$2,$3,$4)",
      [id, user.id, status, note],
    );
    await notify(db, recipient, "ORDER_DELIVERY", "Cập nhật giao nhận đơn hàng", note, {
      orderId: id,
      auctionId: o.auction_id,
    });
    return one(
      db,
      "UPDATE orders SET delivery_status=$2,updated_at=now() WHERE id=$1 RETURNING *",
      [id, status],
    );
  });
}
