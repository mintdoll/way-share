ALTER TABLE routes
    ADD COLUMN photo_data BYTEA,
    ADD COLUMN photo_mime_type VARCHAR(30),
    ADD CONSTRAINT routes_photo_data_mime_check
        CHECK ((photo_data IS NULL) = (photo_mime_type IS NULL)),
    ADD CONSTRAINT routes_photo_mime_type_check
        CHECK (
            photo_mime_type IS NULL
            OR photo_mime_type IN ('image/jpeg', 'image/png', 'image/webp')
        );