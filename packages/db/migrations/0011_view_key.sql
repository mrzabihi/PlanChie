-- 0011 — view_key + view_grant (CIMO phase 3): mysterious invitation card.
-- A 6-digit code (hashed with a salt, never stored raw) grants limited-use
-- access to a private/secret plan. Idempotent so re-running is safe.

CREATE TABLE IF NOT EXISTS "view_key" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "plan_id" uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "key_hash" text NOT NULL,
  "salt" text NOT NULL,
  "max_uses" integer,
  "uses_count" integer NOT NULL DEFAULT 0,
  "expires_at" timestamptz,
  "revoked_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS view_key_plan_idx ON "view_key" ("plan_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'view_key_uses_nonneg_chk' AND conrelid = '"view_key"'::regclass) THEN
    ALTER TABLE "view_key" ADD CONSTRAINT view_key_uses_nonneg_chk CHECK ("uses_count" >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'view_key_max_uses_chk' AND conrelid = '"view_key"'::regclass) THEN
    ALTER TABLE "view_key" ADD CONSTRAINT view_key_max_uses_chk CHECK ("max_uses" IS NULL OR "max_uses" > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'view_key_uses_within_max_chk' AND conrelid = '"view_key"'::regclass) THEN
    ALTER TABLE "view_key" ADD CONSTRAINT view_key_uses_within_max_chk CHECK ("max_uses" IS NULL OR "uses_count" <= "max_uses");
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "view_grant" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "view_key_id" uuid NOT NULL REFERENCES "view_key"("id") ON DELETE CASCADE,
  "user_id" uuid REFERENCES "user"("id") ON DELETE CASCADE,
  "revealed_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS view_grant_key_idx ON "view_grant" ("view_key_id");
CREATE INDEX IF NOT EXISTS view_grant_user_idx ON "view_grant" ("user_id");
