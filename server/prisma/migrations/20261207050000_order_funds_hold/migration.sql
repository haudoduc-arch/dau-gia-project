-- Đơn PAID cũ đã chuyển tiền theo chính sách trước: không cộng lại khi nhận hàng.
ALTER TABLE orders ADD COLUMN funds_status VARCHAR(20) NOT NULL DEFAULT 'NOT_PAID';
ALTER TABLE orders ADD COLUMN funds_held_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN funds_released_at TIMESTAMPTZ;
UPDATE orders SET funds_status='RELEASED',funds_released_at=updated_at WHERE status='PAID';
ALTER TABLE orders ADD CONSTRAINT orders_funds_status_check CHECK (funds_status IN ('NOT_PAID','HELD','RELEASED'));
CREATE INDEX orders_seller_funds ON orders(seller_id,funds_status);
