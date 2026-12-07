/** Tiền giữ và phí người bán chốt theo đơn; phí chỉ được thu khi nhận hàng, không truy thu đơn cũ. */
import { money, dateTime } from "../../../shared/lib/format.js";
export default function OrderFundsStatus({ order }) {
  if (!["PENDING_PAYMENT", "PAID"].includes(order.status)) return null;
  const paid = order.status === "PAID",
    held = order.funds_status === "HELD",
    fee = order.platform_fee_amount || "0",
    net = order.seller_net_amount ?? order.total_amount,
    percent = Number(order.platform_fee_bps || 0) / 100;
  return (
    <div className="found-funds-status" data-status={held ? "HELD" : "RELEASED"}>
      <strong>
        {!paid
          ? "Dự kiến giải ngân cho người bán"
          : held
            ? "Hệ thống đang giữ " + money(order.total_amount)
            : "Đã cộng tiền vào ví người bán"}
      </strong>
      <dl className="found-specs compact">
        <div>
          <dt>Giá bán</dt>
          <dd>{money(order.total_amount)}</dd>
        </div>
        <div>
          <dt>Phí sàn người bán ({percent}%)</dt>
          <dd>{money(fee)}</dd>
        </div>
        <div>
          <dt>Người bán thực nhận</dt>
          <dd>
            <strong>{money(net)}</strong>
          </dd>
        </div>
      </dl>
      <p>
        {!paid || held
          ? "Người mua không trả thêm phí. Hệ thống chỉ thu phí và cộng tiền thực nhận khi người mua xác nhận đã nhận hàng."
          : "Phí đã được đối soát khi giải ngân; thao tác giao nhận tiếp theo không cộng hoặc thu lần nữa."}
      </p>
      {!held && order.funds_released_at && (
        <small>Giải ngân: {dateTime(order.funds_released_at)}</small>
      )}
    </div>
  );
}
