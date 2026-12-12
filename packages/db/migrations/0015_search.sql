-- 0015 — fuzzy search + push device subscription (CIMO phase 6).
--   * pg_trgm for fuzzy Persian matching.
--   * normalized search columns (half-space / Arabic → Persian canonicalized)
--     so «رفقا» (Arabic kaf) and «رفقا» (Persian kaf) match the same query.
--   * device_subscription for push + in-app notifications.
-- Idempotent so re-running is safe.

-- 1. trigram extension (needs superuser/extension owner; guarded)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. normalized search columns
ALTER TABLE "plan"    ADD COLUMN IF NOT EXISTS "search_normal" text;
ALTER TABLE "channel" ADD COLUMN IF NOT EXISTS "name_normal"   text;
ALTER TABLE "user"    ADD COLUMN IF NOT EXISTS "name_normal"   text;

CREATE INDEX IF NOT EXISTS plan_search_trgm_idx
  ON "plan" USING gin ("search_normal" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS channel_name_trgm_idx
  ON "channel" USING gin ("name_normal" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS user_name_trgm_idx
  ON "user" USING gin ("name_normal" gin_trgm_ops);

-- 3. push device subscription (Web Push VAPID keys stored server-side)
CREATE TABLE IF NOT EXISTS "device_subscription" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid REFERENCES "user"("id") ON DELETE CASCADE,
  "endpoint" text NOT NULL,
  "p256dh" text NOT NULL,
  "auth" text NOT NULL,
  "platform" text,
  "user_agent" text,
  "expires_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "last_used_at" timestamptz NOT NULL DEFAULT now()
);

-- one subscription per endpoint (dedup)
CREATE UNIQUE INDEX IF NOT EXISTS device_subscription_endpoint_uq
  ON "device_subscription" ("endpoint");

CREATE INDEX IF NOT EXISTS device_subscription_user_idx ON "device_subscription" ("user_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'device_subscription_platform_chk' AND conrelid = '"device_subscription"'::regclass) THEN
    ALTER TABLE "device_subscription" ADD CONSTRAINT device_subscription_platform_chk CHECK ("platform" IS NULL OR "platform" IN ('web','android','ios'));
  END IF;
END $$;
