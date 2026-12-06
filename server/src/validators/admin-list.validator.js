/** Bộ lọc quản trị được kiểm tra tại BE, áp dụng trước khi đếm và phân trang. */
import { z } from "zod";
import { pageOf } from "./common.validator.js";
export function adminListInput(url, kind) {
  return {
    ...pageOf(url),
    search: z
      .string()
      .trim()
      .max(200)
      .parse(url.searchParams.get("search") || ""),
    filter:
      kind === "users"
        ? z.enum(["ALL", "VERIFIED", "UNVERIFIED"]).parse(url.searchParams.get("verified") || "ALL")
        : z
            .enum(["ALL", "PENDING", "APPROVED", "REJECTED"])
            .parse(url.searchParams.get("approval") || "PENDING"),
    time: z.enum(["ALL", "ELIGIBLE", "EXPIRED"]).parse(url.searchParams.get("time") || "ALL"),
  };
}
