/**
 * Nhận dữ liệu và trả HTTP cho duyệt phiên, xác minh tài khoản và xem thống kê; việc kiểm quyền
 * được thực hiện tại route.
 */
import {
  getAdminAuctionById,
  getAdminPendingAuctions,
  reviewPendingAuction,
} from "../services/auction.service.js";
import { sendError, sendInternalError } from "../utils/api-response.js";
import { isUuid, parsePagination } from "../utils/request-validation.js";
import { z } from "zod";
import { endpoint } from "../utils/endpoint.js";
import { uuid } from "../validators/common.validator.js";
import * as adminService from "../services/admin.service.js";
/** POST admin/auctions/:auctionId/quality: admin xác minh/thu hồi tick chất lượng, độc lập với duyệt đăng bán. */
export const reviewQuality = endpoint((req) =>
  adminService.reviewQuality(
    uuid.parse(req.params.auctionId),
    req.user.id,
    z.object({ verified: z.boolean(), reason: z.string().trim().min(1).max(2000) }).parse(req.body),
  ),
);

/**
 * GET /api/admin/auctions: Xem các phiên gần nhất để quản trị và xét duyệt.
 * Quyền: Chỉ quản trị viên.
 */
export const catalogModerationList = endpoint((req) =>
  req.urlObject.search
    ? adminService.pagedAdminList("auctions", req.urlObject)
    : adminService.listModerationAuctions(),
);
/**
 * POST /api/admin/auctions/:auctionId/review: Duyệt hoặc từ chối phiên kèm lý do, thông báo cho
 * người bán.
 * Quyền: Chỉ quản trị viên.
 * PATCH /api/admin/auctions/:auctionId/moderation: Đường dẫn tương thích của thao tác duyệt/từ
 * chối phiên.
 * Quyền: Chỉ quản trị viên.
 */
export const catalogReview = endpoint((req) =>
  adminService.reviewWithNotification(
    uuid.parse(req.params.auctionId),
    req.user.id,
    z
      .object({
        status: z.enum(["APPROVED", "REJECTED"]),
        reason: z.string().trim().min(1).max(2000),
      })
      .parse(req.body),
  ),
);
/**
 * GET /api/admin/users: Xem các tài khoản gần nhất để xác minh.
 * Quyền: Chỉ quản trị viên.
 */
export const listUsers = endpoint((req) =>
  req.urlObject.search
    ? adminService.pagedAdminList("users", req.urlObject)
    : adminService.listAdminUsers(),
);
/**
 * POST /api/admin/users/:userId/verify: Xác nhận hoặc gỡ trạng thái đã xác minh thủ công của tài
 * khoản.
 * Quyền: Chỉ quản trị viên.
 */
export const verifyParticipant = endpoint((req) =>
  adminService.verifyParticipant(
    uuid.parse(req.params.userId),
    z.object({ verified: z.boolean() }).parse(req.body).verified,
  ),
);
/**
 * GET /api/admin/stats: Xem số tài khoản/phiên/bid và doanh số các đơn đã thanh toán.
 * Quyền: Chỉ quản trị viên.
 */
export const statistics = endpoint(() => adminService.getStatistics());

const requireAdmin = (req, res) => {
  // Auth middleware is expected to attach the authenticated database user as req.user.
  if (!isUuid(req.user?.id)) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication is required.");
    return null;
  }
  if (req.user.role !== "ADMIN") {
    sendError(res, 403, "FORBIDDEN", "Administrator access is required.");
    return null;
  }
  return req.user.id;
};

/**
 * GET /api/admin/auctions/pending: Xem danh sách phiên chờ quản trị viên duyệt.
 * Quyền: Chỉ quản trị viên.
 */
export const getPendingAuctions = async (req, res) => {
  if (!requireAdmin(req, res)) return;

  const pagination = parsePagination(req.query);
  if (pagination.error) {
    return sendError(res, 400, "BAD_REQUEST", pagination.error, pagination.details);
  }

  try {
    const data = await getAdminPendingAuctions(pagination);
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return sendInternalError(res, error, "list auctions for moderation");
  }
};

/**
 * GET /api/admin/auctions/:auctionId: Xem thông tin một phiên trong màn quản trị.
 * Quyền: Chỉ quản trị viên.
 */
export const getAdminAuction = async (req, res) => {
  if (!requireAdmin(req, res)) return;

  const { auctionId } = req.params;
  if (!isUuid(auctionId)) {
    return sendError(res, 400, "BAD_REQUEST", "auctionId must be a valid UUID.", {
      auctionId: "Invalid UUID format.",
    });
  }

  try {
    const auction = await getAdminAuctionById(auctionId);
    if (!auction) return sendError(res, 404, "AUCTION_NOT_FOUND", "Auction not found.");
    return res.status(200).json({ success: true, data: auction });
  } catch (error) {
    return sendInternalError(res, error, "get auction for moderation");
  }
};

export const reviewAuction = async (req, res) => {
  const reviewerId = requireAdmin(req, res);
  if (!reviewerId) return;

  const { auctionId } = req.params;
  if (!isUuid(auctionId)) {
    return sendError(res, 400, "BAD_REQUEST", "auctionId must be a valid UUID.", {
      auctionId: "Invalid UUID format.",
    });
  }

  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return sendError(res, 400, "BAD_REQUEST", "Request body must be a JSON object.");
  }
  if (!["APPROVED", "REJECTED"].includes(body.status)) {
    return sendError(res, 400, "BAD_REQUEST", "status must be APPROVED or REJECTED.", {
      status: "Invalid moderation status.",
    });
  }
  if (body.reason !== undefined && body.reason !== null && typeof body.reason !== "string") {
    return sendError(res, 400, "BAD_REQUEST", "reason must be a string or null.", {
      reason: "Invalid reason.",
    });
  }

  try {
    const result = await reviewPendingAuction(
      auctionId,
      reviewerId,
      body.status,
      typeof body.reason === "string" ? body.reason.trim() || null : null,
    );
    if (result.error === "AUCTION_NOT_FOUND") {
      return sendError(res, 404, result.error, "Auction not found.");
    }
    if (result.error === "AUCTION_NOT_PENDING") {
      return sendError(res, 409, result.error, "Auction is not awaiting moderation.");
    }
    return res.status(200).json({ success: true, data: result.auction });
  } catch (error) {
    return sendInternalError(res, error, "moderate auction");
  }
};
