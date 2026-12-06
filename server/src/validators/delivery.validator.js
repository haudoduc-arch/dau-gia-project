/** Kiểm tra dữ liệu giao nhận theo thao tác; không cho client tự chọn người mua/người bán. */
import { z } from "zod";
export const deliveryInput = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ADDRESS"),
    recipientName: z.string().trim().min(2).max(150),
    recipientPhone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ()-]{8,32}$/, "Số điện thoại chưa hợp lệ.")
      .refine((value) => {
        const digits = value.replace(/\D/g, "");
        return digits.length >= 8 && digits.length <= 15;
      }, "Số điện thoại cần có từ 8 đến 15 chữ số."),
    address: z.string().trim().min(10).max(2000),
  }),
  z.object({
    action: z.literal("SHIP"),
    carrier: z.string().trim().min(2).max(120),
    trackingCode: z.string().trim().max(100).default(""),
  }),
  z.object({ action: z.literal("RECEIVE") }),
]);
