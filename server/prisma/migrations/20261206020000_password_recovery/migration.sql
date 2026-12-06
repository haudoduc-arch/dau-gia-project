-- A requested email is not proof of ownership; this timestamp only limits repeated requests.
ALTER TABLE users ADD COLUMN password_reset_requested_at TIMESTAMPTZ(6);
