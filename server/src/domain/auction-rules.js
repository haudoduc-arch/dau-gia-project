/**
 * Công bố quy chế và dùng chung cách tính/kiểm tra mức trả giá hợp lệ.
 */
import { fail } from "../utils/domain-error.js";

// The project implements one published model: manual ascending bids, fixed close.
export const AUCTION_RULES = Object.freeze({
  version: "2026-12-04",
  method: "MANUAL_ASCENDING",
  closing: "FIXED_DEADLINE",
  firstBid: "AT_LEAST_STARTING_PRICE",
  increment: "MULTIPLES_FROM_STARTING_PRICE",
  tieBreak: "FIRST_ACCEPTED_DATABASE_SEQUENCE",
  paymentWindowHours: 24,
  sellerFeeBasisPoints: 500,
  sellerFeeCollection: "ON_DELIVERY_CONFIRMATION",
  loserRefund: "INTERNAL_WALLET_ON_SETTLEMENT",
  unpaidWinner: "DEPOSIT_TO_SELLER",
  reserve: "STARTING_PRICE",
});

export function nextBidMinimum(auction, hasBids = Number(auction.bid_count) > 0) {
  return (
    BigInt(auction.current_price) + (hasBids ? BigInt(auction.custom_increment) : 0n)
  ).toString();
}

export function assertBidAmount(auction, amount, hasBids) {
  const minimum = nextBidMinimum(auction, hasBids);
  if (
    BigInt(amount) < BigInt(minimum) ||
    (BigInt(amount) - BigInt(auction.starting_price)) % BigInt(auction.custom_increment) !== 0n
  ) {
    fail(409, `Giá tối thiểu ${minimum}, phải đúng bước giá ${auction.custom_increment}.`);
  }
}

export function assertRulesAccepted(input) {
  if (input?.acceptRules !== true || input.rulesVersion !== AUCTION_RULES.version) {
    fail(422, "Vui lòng đọc và đồng ý quy chế phiên đấu giá hiện hành trước khi đặt cọc.");
  }
}
