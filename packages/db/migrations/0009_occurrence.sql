-- 0009 — occurrence (CIMO phase 2): split Plan (template) from Occurrence (instance).
-- A Plan is reusable; an Occurrence carries the concrete schedule + capacity of
-- one instance. Also links a Plan to an optional owning Channel (plan.channel_id).
-- Idempotent so re-running is safe.

-- 1. link a plan to an optional owning channel (NULL = standalone plan)
ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS "channel_id" uuid
  REFERENCES "channel"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS plan_channel_idx ON "plan" ("channel_id");

-- 2. occurrence — scheduled, concrete instance of a plan
CREATE TABLE IF NOT EXISTS "occurrence" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "plan_id" uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "status" text NOT NULL DEFAULT 'scheduled',
  "timezone" text NOT NULL DEFAULT 'Asia/Tehran',
  "starts_at" timestamptz,
  "ends_at" timestamptz,
  "capacity" integer,
  "capacity_unlimited_confirmed_by" uuid REFERENCES "user"("id"),
  "seats_taken" integer NOT NULL DEFAULT 0,
  "published_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  "deleted_at" timestamptz
);

CREATE INDEX IF NOT EXISTS occurrence_plan_idx ON "occurrence" ("plan_id");
CREATE INDEX IF NOT EXISTS occurrence_starts_idx
  ON "occurrence" ("starts_at")
  WHERE "deleted_at" IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'occurrence_status_chk' AND conrelid = '"occurrence"'::regclass) THEN
    ALTER TABLE "occurrence" ADD CONSTRAINT occurrence_status_chk CHECK ("status" IN ('scheduled','open','full','in_progress','completed','cancelled'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'occurrence_capacity_chk' AND conrelid = '"occurrence"'::regclass) THEN
    ALTER TABLE "occurrence" ADD CONSTRAINT occurrence_capacity_chk CHECK ("capacity" IS NULL OR "capacity" > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'occurrence_seats_nonneg_chk' AND conrelid = '"occurrence"'::regclass) THEN
    ALTER TABLE "occurrence" ADD CONSTRAINT occurrence_seats_nonneg_chk CHECK ("seats_taken" >= 0);
  END IF;
  -- I1 (per-instance): never oversell — enforced at the DB, not just code.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'occurrence_seats_within_capacity_chk' AND conrelid = '"occurrence"'::regclass) THEN
    ALTER TABLE "occurrence" ADD CONSTRAINT occurrence_seats_within_capacity_chk CHECK ("capacity" IS NULL OR "seats_taken" <= "capacity");
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'occurrence_paid_unlimited_confirmed_chk' AND conrelid = '"occurrence"'::regclass) THEN
    ALTER TABLE "occurrence" ADD CONSTRAINT occurrence_paid_unlimited_confirmed_chk CHECK ("capacity" IS NOT NULL OR "capacity_unlimited_confirmed_by" IS NOT NULL);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'occurrence_time_order_chk' AND conrelid = '"occurrence"'::regclass) THEN
    ALTER TABLE "occurrence" ADD CONSTRAINT occurrence_time_order_chk CHECK ("starts_at" IS NULL OR "ends_at" IS NULL OR "ends_at" > "starts_at");
  END IF;
END $$;
