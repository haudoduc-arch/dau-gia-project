-- Vé chỉ được gửi trong email Firebase, không trả bí mật qua API yêu cầu gửi thư.
CREATE TABLE order_payment_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  email VARCHAR(320) NOT NULL,
  amount DECIMAL(18,0) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  sent_at TIMESTAMPTZ,
  verified_at TIMESTAMPTZ,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX order_payment_confirmations_user_time ON order_payment_confirmations(user_id,created_at DESC);
CREATE INDEX order_payment_confirmations_order_time ON order_payment_confirmations(order_id,created_at DESC);
