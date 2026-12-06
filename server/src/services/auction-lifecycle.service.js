/**
 * Điều phối nghiệp vụ tìm phiên đã hết giờ và xử lý đơn quá hạn; giao việc đọc/ghi DB cho
 * repository.
 */
import { tick } from "../repositories/auction-lifecycle.repository.js";
import { expireTopups } from "../repositories/topup.repository.js";
import { sendAuctionReminders } from "../repositories/reminder.repository.js";

export async function processDueAuctions() {
  await tick();
  await expireTopups();
  await sendAuctionReminders();
}
