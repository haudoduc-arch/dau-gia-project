/**
 * Điều phối nghiệp vụ tra cứu sản phẩm/phiên, đăng bán, lịch sử và đăng ký tham gia; giao việc
 * đọc/ghi DB cho repository.
 */
// Extended catalog uses the same controller/service/repository boundary.
import * as catalog from "../repositories/catalog.repository.js";
import { settle } from "../repositories/auction-settlement.repository.js";
import { joinAuction, cancelWithRefund } from "../repositories/deposit.repository.js";
import { fail } from "../utils/domain-error.js";
import { updateListing } from "../repositories/listing-update.repository.js";
import { publishAuction } from "../realtime/events.js";

/** Sửa nội dung và buộc duyệt lại; chỉ phát sự kiện sau khi dữ liệu đã commit. */
export async function updateCatalogListing(id, user, input) {
  const result = await updateListing(id, user, input);
  publishAuction(id);
  return result;
}

export const listCatalogAuctions = (url) => catalog.listAuctions(url);
/**
 * Chốt phiên nếu đã đến hạn trước khi trả snapshot chi tiết cho người xem.
 */
export async function getCatalogAuction(id, user, url, historyOnly = false) {
  await settle(id);
  return catalog.findCatalogDetails(id, user, url, historyOnly);
}
export const createCatalogAuction = (userId, input) => catalog.insertCatalogAuction(userId, input);
export const listSellerAuctions = (userId) => catalog.findSellerCatalogAuctions(userId);
export const listMyBids = (userId) => catalog.findUserBids(userId);
export const joinCatalogAuction = (id, user, consent) => joinAuction(id, user, consent);
export const cancelCatalogAuction = (id, user, reason) => cancelWithRefund(id, user, reason);

/**
 * Chỉ trả kết quả công khai sau khi phiên đã được chốt ENDED.
 */
export async function getAuctionResult(id, user, url) {
  const a = await getCatalogAuction(id, user, url);
  if (a.status !== "ENDED") fail(409, "Kết quả được công bố sau khi phiên kết thúc.");
  return a.result;
}
