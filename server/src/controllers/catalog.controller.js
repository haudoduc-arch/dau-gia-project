/**
 * Nhận dữ liệu và trả HTTP cho tra cứu sản phẩm/phiên, đăng bán, lịch sử và đăng ký tham gia; việc
 * kiểm quyền được thực hiện tại route.
 */
import { endpoint } from "../utils/endpoint.js";
import { uuid } from "../validators/common.validator.js";
import { auctionInput } from "../validators/auction.validator.js";
import {
  listCatalogAuctions,
  getCatalogAuction,
  createCatalogAuction,
  listSellerAuctions,
  joinCatalogAuction,
  listMyBids,
} from "../services/catalog.service.js";
import { z } from "zod";
import { cancelCatalogAuction } from "../services/catalog.service.js";
import { AUCTION_RULES } from "../domain/auction-rules.js";
import { getAuctionResult } from "../services/catalog.service.js";
import { updateCatalogListing } from "../services/catalog.service.js";

/** PATCH /api/auctions/:auctionId/listing: người bán sửa sản phẩm/ảnh/địa điểm và gửi duyệt lại. */
export const updateListing = endpoint((req) =>
  updateCatalogListing(uuid.parse(req.params.auctionId), req.user, auctionInput.parse(req.body)),
);

/**
 * POST /api/auctions/:auctionId/cancel: Hủy phiên đủ điều kiện và hoàn các khoản cọc đang giữ.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 * PATCH /api/auctions/:auctionId/cancel: Đường dẫn tương thích để hủy phiên, cùng quy tắc hoàn
 * cọc.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const cancelCatalog = endpoint((req) =>
  cancelCatalogAuction(
    uuid.parse(req.params.auctionId),
    req.user,
    z.object({ reason: z.string().trim().min(5).max(2000) }).parse(req.body).reason,
  ),
);
/**
 * GET /api/auctions: Tìm, lọc và phân trang các phiên đã được duyệt.
 * Quyền: Không cần đăng nhập.
 */
export const listCatalog = endpoint((req) => listCatalogAuctions(req.urlObject));
/**
 * GET /api/auctions/:auctionId: Xem chi tiết sản phẩm, giá, lịch sử và thông tin tham gia của
 * người xem.
 * Quyền: Khách được xem; đăng nhập để có thông tin riêng.
 */
export const catalogDetail = endpoint((req) =>
  getCatalogAuction(uuid.parse(req.params.auctionId), req.user, req.urlObject),
);
/**
 * GET /api/auctions/:auctionId/bids: Xem lịch sử những lượt trả giá đã được chấp nhận, có phân
 * trang.
 * Quyền: Khách được xem; đăng nhập để có thông tin riêng.
 * GET /api/bids/auctions/:auctionId: Đường dẫn tương thích của lịch sử trả giá công khai.
 * Quyền: Khách được xem; đăng nhập để có thông tin riêng.
 */
export const catalogHistory = endpoint((req) =>
  getCatalogAuction(uuid.parse(req.params.auctionId), req.user, req.urlObject, true),
);
/**
 * POST /api/auctions: Tạo sản phẩm, ảnh và phiên từ form đăng bán; phiên mới cần được quản trị
 * viên duyệt.
 */
export const createCatalog = endpoint(
  (req) => createCatalogAuction(req.user.id, auctionInput.parse(req.body)),
  201,
);
/**
 * GET /api/me/auctions: Xem những phiên do chính tài khoản đăng bán.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const myAuctions = endpoint((req) => listSellerAuctions(req.user.id));
/**
 * GET /api/me/bids: Xem các lượt trả giá gần nhất của chính tài khoản.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const myBids = endpoint((req) => listMyBids(req.user.id));
/**
 * POST /api/auctions/:auctionId/join: Xác nhận quy chế và giữ cọc cho phiên đã duyệt, kể cả trước
 * giờ mở.
 * Quyền: Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu.
 */
export const joinCatalog = endpoint((req) =>
  joinCatalogAuction(uuid.parse(req.params.auctionId), req.user, req.body),
);

/**
 * GET /api/auctions/rules: Công bố phương thức và phiên bản quy chế hiện hành.
 * Quyền: Không cần đăng nhập.
 */
export const auctionRules = endpoint(() => AUCTION_RULES);

/**
 * GET /api/auctions/:auctionId/result: Công bố kết quả sau khi phiên đã chốt; dùng mã người tham
 * gia.
 * Quyền: Khách được xem; đăng nhập để có thông tin riêng.
 */
export const auctionResult = endpoint((req) =>
  getAuctionResult(uuid.parse(req.params.auctionId), req.user, req.urlObject),
);
