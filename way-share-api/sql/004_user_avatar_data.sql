ALTER TABLE users
    ADD COLUMN avatar_data BYTEA,
    ADD COLUMN avatar_mime_type VARCHAR(30),
    ADD CONSTRAINT users_avatar_data_mime_check
        CHECK ((avatar_data IS NULL) = (avatar_mime_type IS NULL)),
    ADD CONSTRAINT users_avatar_mime_type_check
        CHECK (
            avatar_mime_type IS NULL
            OR avatar_mime_type IN ('image/jpeg', 'image/png', 'image/webp')
        );