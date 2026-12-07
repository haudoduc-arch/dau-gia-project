/**
 * Kiểm tra sản phẩm và điều kiện tạo phiên: giá, cọc, ảnh và thời gian.
 */
import { z } from "zod";
import { uuid, money, positiveMoney } from "./common.validator.js";
import { locationInput } from "./location.validator.js";

export const auctionInput = z
  .object({
    categoryId: uuid,
    name: z.string().trim().min(3).max(200),
    condition: z.string().min(1).max(100),
    qualityRequested: z.boolean().default(false),
    description: z.string().max(20000).default(""),
    story: z.string().max(10000).default(""),
    shippingInfo: z.string().max(4000).default(""),
    location: locationInput.nullable().optional(),
    specifications: z
      .object({
        material: z.string().max(300).default(""),
        dimensions: z.string().max(300).default(""),
        origin: z.string().max(300).default(""),
        includes: z.string().max(1000).default(""),
      })
      .default({}),
    images: z
      .array(
        z
          .string()
          .url()
          .max(2000)
          .refine((v) => /^https?:\/\//.test(v)),
      )
      .max(8)
      .default([]),
    startingPrice: positiveMoney,
    customIncrement: positiveMoney,
    depositAmount: money,
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
  })
  .refine((v) => new Date(v.endTime) > new Date(v.startTime), "Thời gian kết thúc phải sau bắt đầu")
  .refine((v) => new Date(v.endTime) > new Date(), "Thời gian kết thúc phải ở tương lai")
  .refine(
    (v) => BigInt(v.depositAmount) <= BigInt(v.startingPrice),
    "Cọc không vượt quá giá khởi điểm",
  );
