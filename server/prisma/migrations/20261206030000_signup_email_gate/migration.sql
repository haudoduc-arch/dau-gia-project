-- Existing accounts keep the previous login policy; new web registrations explicitly require email.
ALTER TABLE users ADD COLUMN email_verification_required BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE email_verification_tickets (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 token_hash VARCHAR(64) NOT NULL UNIQUE,
 expires_at TIMESTAMPTZ(6) NOT NULL,
 consumed_at TIMESTAMPTZ(6),
 created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now()
);
CREATE INDEX email_verification_tickets_user_expiry ON email_verification_tickets(user_id,expires_at);
