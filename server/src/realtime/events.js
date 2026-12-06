/**
 * Phát sau commit: bid mang dữ liệu công khai để cập nhật trực tiếp; thay đổi khác yêu cầu đọc API.
 */
export function publishAuction(auctionId, bidUpdate) {
  globalThis.auctionIO?.to(`auction:${auctionId}`).emit("auction:updated", {
    auctionId,
    serverTime: new Date().toISOString(),
    ...bidUpdate,
  });
}
