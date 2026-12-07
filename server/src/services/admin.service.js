/**
 * Điều phối nghiệp vụ duyệt phiên, xác minh tài khoản và xem thống kê; giao việc đọc/ghi DB cho
 * repository.
 */
import * as repository from "../repositories/admin.repository.js";
import { publishAuction } from "../realtime/events.js";
import { adminList } from "../repositories/admin-list.repository.js";
import { adminListInput } from "../validators/admin-list.validator.js";
import { verifyProductQuality } from "../repositories/product-quality.repository.js";
/** Tick chất lượng có quyết định riêng; chỉ phát realtime sau transaction xác minh đã COMMIT. */
export async function reviewQuality(id, reviewerId, input) {
  const result = await verifyProductQuality(id, reviewerId, input);
  publishAuction(id);
  return result;
}

/** Có query dùng hợp đồng phân trang mới; giữ mảng của API cũ khi không truyền query. */
export const pagedAdminList = (kind, url) => adminList(kind, adminListInput(url, kind));

export const listModerationAuctions = () => repository.findModerationAuctions();
export const listAdminUsers = () => repository.findAdminUsers();
export const verifyParticipant = (id, verified) => repository.verifyUser(id, verified);
export const getStatistics = () => repository.findAdminStatistics();
export async function reviewWithNotification(id, reviewerId, input) {
  const result = await repository.moderateWithNotification(id, reviewerId, input);
  publishAuction(id);
  return result;
}
