/**
 * Định nghĩa API cho duyệt phiên, xác minh tài khoản và xem thống kê; các route đang mở được tập
 * hợp trong routes/index.js.
 */
import { getAdminAuction, getPendingAuctions } from "../controllers/admin.controller.js";
import * as catalog from "../controllers/admin.controller.js";
import { report, csv } from "../controllers/auction-report.controller.js";

export const endpoints = [
  ["GET", "admin/reports/auctions", report, "admin"],
  ["GET", "admin/reports/auctions.csv", csv, "admin"],
  ["GET", "admin/auctions", catalog.catalogModerationList, "admin"],
  ["GET", "admin/auctions/pending", getPendingAuctions, "admin"],
  ["GET", "admin/auctions/:auctionId", getAdminAuction, "admin"],
  ["POST", "admin/auctions/:auctionId/review", catalog.catalogReview, "admin"],
  ["POST", "admin/auctions/:auctionId/quality", catalog.reviewQuality, "admin"],
  ["PATCH", "admin/auctions/:auctionId/moderation", catalog.catalogReview, "admin"],
  ["GET", "admin/users", catalog.listUsers, "admin"],
  ["POST", "admin/users/:userId/verify", catalog.verifyParticipant, "admin"],
  ["GET", "admin/stats", catalog.statistics, "admin"],
];
