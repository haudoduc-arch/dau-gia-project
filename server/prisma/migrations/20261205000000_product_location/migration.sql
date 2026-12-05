ALTER TABLE products
  ADD COLUMN location_label varchar(300),
  ADD COLUMN latitude double precision,
  ADD COLUMN longitude double precision,
  ADD CONSTRAINT products_location_complete CHECK (
    (location_label IS NULL AND latitude IS NULL AND longitude IS NULL)
    OR (location_label IS NOT NULL AND latitude IS NOT NULL AND longitude IS NOT NULL
      AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
  );

CREATE INDEX products_coordinates_idx ON products(latitude, longitude)
  WHERE latitude IS NOT NULL AND longitude IS NOT NULL;
