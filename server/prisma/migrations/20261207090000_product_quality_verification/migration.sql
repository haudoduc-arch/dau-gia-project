-- Duyệt đăng bán khác với xác minh chất lượng; không tự cấp tick cho sản phẩm cũ.
ALTER TABLE products ADD COLUMN quality_requested BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN quality_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE products ADD COLUMN quality_reviewed_at TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN quality_reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE products ADD COLUMN quality_review_note VARCHAR(2000) NOT NULL DEFAULT '';
ALTER TABLE products ADD CONSTRAINT products_quality_verification CHECK (NOT quality_verified OR (quality_requested AND quality_reviewed_at IS NOT NULL));
CREATE INDEX products_quality_verified ON products(quality_verified,status);
