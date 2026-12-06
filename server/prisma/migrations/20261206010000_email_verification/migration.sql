-- Email ownership is independent of the existing administrator verification flag.
ALTER TABLE users ADD COLUMN email_verified_at TIMESTAMPTZ(6);
ALTER TABLE users ADD COLUMN email_verification_requested_at TIMESTAMPTZ(6);
