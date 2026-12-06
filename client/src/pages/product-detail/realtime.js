/**
 * Áp dụng một bid đã commit theo phiên bản số lượt; thiếu sự kiện thì yêu cầu snapshot HTTP.
 * Phiên bản chỉ dành cho luồng bid, không thay thế đồng bộ cọc/đơn/duyệt/chốt phiên qua API.
 */
export function mergeBidUpdate(snapshot, event) {
  const fallback = { snapshot, refresh: true };
  if (!snapshot || event?.auctionId !== snapshot.id) return fallback;
  if (event.kind !== "bid" || event.schemaVersion !== 1) return fallback;
  const version = event.bidVersion;
  if (!Number.isSafeInteger(version) || version < 1 || event.bidCount !== version) return fallback;
  if (version <= snapshot.bid_count) return { snapshot, refresh: false };
  if (version !== snapshot.bid_count + 1 || ["ENDED", "CANCELLED"].includes(snapshot.status))
    return fallback;
  const bid = event.bid;
  if (
    !bid?.id ||
    !bid.bidder_label ||
    !/^[0-9]+$/.test(bid.sequence) ||
    !/^[0-9]{1,15}$/.test(event.currentPrice) ||
    bid.amount !== event.currentPrice ||
    !/^[0-9]{1,15}$/.test(event.nextMinimum) ||
    !Number.isFinite(Date.parse(bid.created_at)) ||
    !Number.isFinite(Date.parse(event.serverTime)) ||
    typeof event.leaderKey !== "string" ||
    !Object.hasOwn(snapshot, "viewerBidderKey")
  )
    return fallback;
  if (
    BigInt(event.currentPrice) < BigInt(snapshot.nextMinimum) ||
    BigInt(event.nextMinimum) !== BigInt(event.currentPrice) + BigInt(snapshot.custom_increment) ||
    (snapshot.bids?.[0] && BigInt(bid.sequence) <= BigInt(snapshot.bids[0].sequence))
  )
    return fallback;
  return {
    refresh: false,
    snapshot: {
      ...snapshot,
      current_price: event.currentPrice,
      nextMinimum: event.nextMinimum,
      bid_count: version,
      status: "ACTIVE",
      phase: "ACTIVE",
      winner_id: undefined,
      isLeading: !!snapshot.viewerBidderKey && snapshot.viewerBidderKey === event.leaderKey,
      bids: [bid, ...(snapshot.bids || []).filter((item) => item.id !== bid.id)].slice(0, 20),
      serverTime: event.serverTime,
    },
  };
}
