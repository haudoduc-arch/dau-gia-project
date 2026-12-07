-- Phí người bán được chốt ở đơn, tính trên giá thắng; không truy thu đơn đã giải ngân.
ALTER TABLE orders ADD COLUMN platform_fee_bps INTEGER NOT NULL DEFAULT 500;
UPDATE orders SET platform_fee_bps=0 WHERE funds_status='RELEASED';
ALTER TABLE orders ADD CONSTRAINT orders_platform_fee_rate CHECK (platform_fee_bps BETWEEN 0 AND 10000);
-- PostgreSQL tính chính xác VND, làm tròn 0,5 lên 1; client không ghi đè được hai cột này.
ALTER TABLE orders ADD COLUMN platform_fee_amount DECIMAL(18,0) GENERATED ALWAYS AS (round(total_amount*platform_fee_bps/10000)) STORED;
ALTER TABLE orders ADD COLUMN seller_net_amount DECIMAL(18,0) GENERATED ALWAYS AS (total_amount-round(total_amount*platform_fee_bps/10000)) STORED;
CREATE TABLE platform_fees (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
 seller_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 amount DECIMAL(18,0) NOT NULL CHECK (amount>=0),
 rate_bps INTEGER NOT NULL CHECK (rate_bps BETWEEN 0 AND 10000),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX platform_fees_seller_time ON platform_fees(seller_id,created_at DESC);
