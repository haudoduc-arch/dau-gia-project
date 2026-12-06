-- Giao nhận độc lập với trạng thái thanh toán, giữ nguyên chứng từ và số dư đã ghi.
ALTER TABLE users ADD COLUMN auction_reminders_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE orders
  ADD COLUMN delivery_status varchar(24) NOT NULL DEFAULT 'AWAITING_DETAILS',
  ADD COLUMN recipient_name varchar(150),
  ADD COLUMN recipient_phone varchar(32),
  ADD COLUMN delivery_address text,
  ADD COLUMN carrier varchar(120),
  ADD COLUMN tracking_code varchar(100),
  ADD COLUMN shipped_at timestamptz(6),
  ADD COLUMN delivered_at timestamptz(6),
  ADD CONSTRAINT orders_delivery_status_check CHECK (delivery_status IN ('AWAITING_DETAILS','READY','SHIPPED','DELIVERED')),
  ADD CONSTRAINT orders_delivery_details_check CHECK (
    (recipient_name IS NULL AND recipient_phone IS NULL AND delivery_address IS NULL) OR
    (recipient_name IS NOT NULL AND recipient_phone IS NOT NULL AND delivery_address IS NOT NULL));

CREATE TABLE order_delivery_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status varchar(24) NOT NULL CHECK (status IN ('READY','SHIPPED','DELIVERED')),
  note varchar(1000) NOT NULL DEFAULT '',
  created_at timestamptz(6) NOT NULL DEFAULT now()
);
CREATE INDEX order_delivery_events_order_id_created_at_idx ON order_delivery_events(order_id,created_at);

-- Khóa chống nhắc trùng vẫn còn sau restart, hoặc khi có nhiều worker cùng chạy.
CREATE UNIQUE INDEX notifications_auction_reminder_once
  ON notifications(user_id,type,(data->>'auctionId'),(data->>'scheduledFor'))
  WHERE type IN ('AUCTION_START_REMINDER','AUCTION_END_REMINDER');
