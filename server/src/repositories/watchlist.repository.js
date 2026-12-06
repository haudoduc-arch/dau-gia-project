/**
 * Đọc/ghi PostgreSQL cho danh sách phiên người dùng đã lưu; giữ kiểm tra phụ thuộc dữ liệu ở tầng
 * DB.
 */
import prisma from "../config/prisma.js";
import { pool, one } from "../config/database.js";
import { selectAuction } from "./catalog.repository.js";
import { fail } from "../utils/domain-error.js";

const watchlistSelection = {
  auction: {
    select: {
      id: true,
      status: true,
      approvalStatus: true,
      currentPrice: true,
      startTime: true,
      endTime: true,
      _count: { select: { bids: true } },
      product: {
        select: {
          id: true,
          name: true,
          condition: true,
          category: { select: { id: true, name: true, slug: true } },
          images: {
            orderBy: { sortOrder: "asc" },
            select: { id: true, imageUrl: true, sortOrder: true },
          },
        },
      },
    },
  },
};

export const findUserWatchlistEntries = ({ userId, skip, take }) =>
  prisma.watchlist.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { auctionId: "asc" }],
    skip,
    take,
    select: {
      userId: true,
      auctionId: true,
      createdAt: true,
      ...watchlistSelection,
    },
  });

export const countUserWatchlistEntries = (userId) => prisma.watchlist.count({ where: { userId } });

export const findPublicAuction = (id) =>
  prisma.auction.findFirst({
    where: {
      id,
      approvalStatus: "APPROVED",
      product: { is: { category: { isActive: true } } },
    },
    select: { id: true },
  });

export const createUserWatchlistEntry = ({ userId, auctionId }) =>
  prisma.watchlist.create({
    data: { userId, auctionId },
    select: {
      userId: true,
      auctionId: true,
      createdAt: true,
    },
  });

export const deleteUserWatchlistEntry = async ({ userId, auctionId }) => {
  const result = await prisma.watchlist.deleteMany({
    where: { userId, auctionId },
  });
  return result.count === 1;
};

export const findSavedCatalog = (userId) =>
  pool
    .query(
      `${selectAuction} JOIN watchlists w ON w.auction_id=a.id WHERE w.user_id=$1 AND a.approval_status='APPROVED' ORDER BY w.created_at DESC`,
      [userId],
    )
    .then((r) => r.rows);
export async function setSavedCatalog(userId, { auctionId, saved }) {
  if (
    !(await one(pool, "SELECT id FROM auctions WHERE id=$1 AND approval_status='APPROVED'", [
      auctionId,
    ]))
  )
    fail(404, "Không tìm thấy phiên.");
  if (saved)
    await pool.query(
      "INSERT INTO watchlists(user_id,auction_id) VALUES($1,$2) ON CONFLICT DO NOTHING",
      [userId, auctionId],
    );
  else
    await pool.query("DELETE FROM watchlists WHERE user_id=$1 AND auction_id=$2", [
      userId,
      auctionId,
    ]);
  return { saved };
}
