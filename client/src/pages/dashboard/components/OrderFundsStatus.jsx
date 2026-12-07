/** Phân biệt tiền hệ thống đang giữ và tiền đã cộng ví người bán, kể cả đơn cũ trước migration. */
import { money, dateTime } from "../../../shared/lib/format.js";
export default function OrderFundsStatus({ order }) {
  if (order.status !== "PAID") return null;
  const held = order.funds_status === "HELD";
  return (
    <div className="found-funds-status" data-status={held ? "HELD" : "RELEASED"}>
      <strong>
        {held ? "Hệ thống đang giữ " + money(order.total_amount) : "Đã cộng tiền vào ví người bán"}
      </strong>
      <p>
        {held
          ? "Tiền chỉ chuyển cho người bán khi người mua bấm xác nhận đã nhận hàng."
          : "Đơn này đã giải ngân; thao tác giao nhận tiếp theo không cộng tiền lần nữa."}
      </p>
      {!held && order.funds_released_at && (
        <small>Giải ngân: {dateTime(order.funds_released_at)}</small>
      )}
    </div>
  );
}
