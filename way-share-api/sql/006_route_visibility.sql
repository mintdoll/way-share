BEGIN;

ALTER TABLE routes
    ADD COLUMN IF NOT EXISTS visibility VARCHAR(20);

UPDATE routes
SET visibility = CASE
    WHEN is_public THEN 'public'
    ELSE 'private'
END
WHERE visibility IS NULL;

ALTER TABLE routes
    ALTER COLUMN visibility SET DEFAULT 'public',
    ALTER COLUMN visibility SET NOT NULL;

ALTER TABLE routes
    DROP CONSTRAINT IF EXISTS routes_visibility_check;

ALTER TABLE routes
    ADD CONSTRAINT routes_visibility_check
        CHECK (visibility IN ('public', 'followers', 'private'));

COMMIT;
