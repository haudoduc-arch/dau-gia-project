/** Kiểm tra giá/lịch sử không cập nhật lùi, gửi trùng, thiếu sự kiện và đồng bộ quyền dẫn đầu. */
import test from "node:test";
import assert from "node:assert/strict";
import { mergeBidUpdate } from "../../src/pages/product-detail/realtime.js";
const snapshot = {
  id: "auction",
  bid_count: 0,
  current_price: "100000",
  nextMinimum: "100000",
  custom_increment: "10000",
  status: "SCHEDULED",
  viewerBidderKey: "my-key",
  bids: [],
  participation: { status: "HELD" },
  order: null,
};
const event = {
  auctionId: "auction",
  kind: "bid",
  schemaVersion: 1,
  bidVersion: 1,
  bidCount: 1,
  currentPrice: "100000",
  nextMinimum: "110000",
  leaderKey: "my-key",
  serverTime: new Date().toISOString(),
  bid: {
    id: "bid-1",
    amount: "100000",
    sequence: "998",
    bidder_label: "Người tham gia ABC123",
    created_at: new Date().toISOString(),
  },
};
test("bid liên tiếp cập nhật giá, lịch sử, người dẫn đầu và giữ dữ liệu riêng", () => {
  const result = mergeBidUpdate(snapshot, event);
  assert.equal(result.refresh, false);
  assert.equal(result.snapshot.current_price, "100000");
  assert.equal(result.snapshot.nextMinimum, "110000");
  assert.equal(result.snapshot.bid_count, 1);
  assert.equal(result.snapshot.status, "ACTIVE");
  assert.equal(result.snapshot.isLeading, true);
  assert.equal(result.snapshot.participation, snapshot.participation);
  assert.equal(result.snapshot.bids[0].id, "bid-1");
  const second = mergeBidUpdate(result.snapshot, {
    ...event,
    bidVersion: 2,
    bidCount: 2,
    currentPrice: "110000",
    nextMinimum: "120000",
    leaderKey: "other-key",
    bid: { ...event.bid, id: "bid-2", amount: "110000", sequence: "1005" },
  });
  assert.equal(second.refresh, false);
  assert.equal(second.snapshot.isLeading, false);
  assert.deepEqual(
    second.snapshot.bids.map((b) => b.id),
    ["bid-2", "bid-1"],
  );
  // Sequence toàn bảng được phép nhảy số; phiên bản số lượt của phiên vẫn liên tiếp.
});
test("event trùng hoặc cũ không ghi đè giá hay thêm lịch sử", () => {
  const current = mergeBidUpdate(snapshot, event).snapshot;
  assert.equal(mergeBidUpdate(current, event).snapshot, current);
  assert.equal(mergeBidUpdate(current, event).refresh, false);
});
test("thiếu snapshot, nhảy phiên bản, payload cũ hoặc sai cần API phục hồi", () => {
  assert.equal(mergeBidUpdate(null, event).refresh, true);
  assert.equal(mergeBidUpdate(snapshot, { ...event, bidVersion: 2, bidCount: 2 }).refresh, true);
  assert.equal(mergeBidUpdate(snapshot, { auctionId: "auction" }).refresh, true);
  assert.equal(mergeBidUpdate(snapshot, { ...event, nextMinimum: "100000" }).refresh, true);
  assert.equal(
    mergeBidUpdate(snapshot, { ...event, bid: { ...event.bid, sequence: "invalid" } }).refresh,
    true,
  );
  assert.equal(mergeBidUpdate({ ...snapshot, status: "ENDED" }, event).refresh, true);
});
