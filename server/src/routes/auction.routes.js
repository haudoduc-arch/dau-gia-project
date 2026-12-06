/**
 * Định nghĩa API cho quản lý phiên theo giao diện API MVC gốc; các route đang mở được tập hợp
 * trong routes/index.js.
 */
import { createAuction, updateAuction } from "../controllers/auction.controller.js";
import * as catalog from "../controllers/catalog.controller.js";
import { placeVerifiedBid } from "../controllers/bid.controller.js";

export const endpoints = [
  ["GET", "auctions/rules", catalog.auctionRules, "public"],
  ["GET", "auctions/:auctionId/result", catalog.auctionResult, "optional"],
  ["GET", "auctions", catalog.listCatalog, "public"],
  [
    "POST",
    "auctions",
    async (req, res, next) =>
      req.body?.productId ? createAuction(req, res, next) : catalog.createCatalog(req, res, next),
    "user",
  ],
  ["GET", "auctions/:auctionId", catalog.catalogDetail, "optional"],
  ["GET", "auctions/:auctionId/bids", catalog.catalogHistory, "optional"],
  ["POST", "auctions/:auctionId/join", catalog.joinCatalog, "user"],
  ["POST", "auctions/:auctionId/bids", placeVerifiedBid, "user"],
  ["POST", "auctions/:auctionId/cancel", catalog.cancelCatalog, "user"],
  ["PATCH", "auctions/:auctionId/cancel", catalog.cancelCatalog, "user"],
  ["PATCH", "auctions/:auctionId", updateAuction, "user"],
  ["PATCH", "auctions/:auctionId/listing", catalog.updateListing, "user"],
  ["GET", "me/auctions", catalog.myAuctions, "user"],
  ["GET", "me/bids", catalog.myBids, "user"],
];
