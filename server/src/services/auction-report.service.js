/**
 * Điều phối nghiệp vụ báo cáo kết quả phiên, tổng tiền và xuất CSV; giao việc đọc/ghi DB cho
 * repository.
 */
import { z } from "zod";
import { auctionReport } from "../repositories/auction-report.repository.js";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v,
    "Ngày không hợp lệ",
  )
  .optional();
const input = z
  .object({
    from: date,
    to: date,
    categoryId: z.string().uuid().optional(),
    search: z.string().max(200).default(""),
    status: z
      .enum(["ALL", "ACTIVE", "SCHEDULED", "ENDED", "CANCELLED", "PENDING", "REJECTED"])
      .default("ALL"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, "Ngày bắt đầu phải trước ngày kết thúc");
export const getAuctionReport = (query, options) => auctionReport(input.parse(query), options);
/**
 * Xuất CSV có BOM để mở tiếng Việt, đặt dấu nháy đúng và chặn ô bị hiểu thành công thức.
 */
export function reportCsv(items) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const headings = [
    "Mã phiên",
    "Sản phẩm",
    "Danh mục",
    "Người bán",
    "Kết thúc UTC",
    "Trạng thái",
    "Người thắng",
    "Giá cuối VND",
    "Lượt trả giá",
    "Người tham gia",
    "Đơn hàng",
    "Cọc giữ",
    "Cọc hoàn",
    "Cọc khấu trừ",
    "Cọc mất",
    "Phí sàn đã thu VND",
    "Thực nhận người bán VND",
  ];
  return (
    "\uFEFF" +
    [
      headings,
      ...items.map((a) => [
        a.id,
        a.name,
        a.category,
        a.seller,
        new Date(a.end_time).toISOString(),
        a.phase,
        a.winner,
        a.current_price,
        a.bid_count,
        a.participant_count,
        a.order_status,
        a.held,
        a.refunded,
        a.applied,
        a.forfeited,
        a.collected_fee,
        a.funds_status === "RELEASED" ? a.seller_net_amount : "Chưa giải ngân",
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}
