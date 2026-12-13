-- 0028_plan_access_disclosure.sql
-- Owner directive 2026-12-13: three access levels, online/hybrid meeting link
-- with scheduled reveal, exact-address reveal time, and age/physical policy.
--
-- All statements are idempotent (IF NOT EXISTS / guarded DO blocks) so the
-- migration is safe to re-run. No data is destroyed; every new column is
-- nullable or has a safe default.

-- ── 1. Three-level visibility ─────────────────────────────────────────────
-- The `visibility` column is text; the app-level enum now allows
-- public | private | confidential. No DB change is required for the value
-- itself, but we add a CHECK to keep the set closed at the storage layer.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'plan_visibility_chk'
  ) THEN
    ALTER TABLE "plan"
      ADD CONSTRAINT "plan_visibility_chk"
      CHECK ("visibility" IN ('public', 'private', 'confidential'));
  END IF;
END $$;

-- ── 2. Online / hybrid meeting link + scheduled reveal ────────────────────
ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS "meeting_link" text;
ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS "meeting_link_reveal_at" timestamptz;

-- ── 3. Age & physical policy ──────────────────────────────────────────────
ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS "age_min" integer;
ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS "age_max" integer;
ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS "requires_guardian" boolean NOT NULL DEFAULT false;
ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS "physical_level" text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'plan_physical_level_chk'
  ) THEN
    ALTER TABLE "plan"
      ADD CONSTRAINT "plan_physical_level_chk"
      CHECK ("physical_level" IS NULL OR "physical_level" IN ('easy', 'moderate', 'hard', 'extreme'));
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'plan_age_range_chk'
  ) THEN
    ALTER TABLE "plan"
      ADD CONSTRAINT "plan_age_range_chk"
      CHECK (
        "age_min" IS NULL OR "age_max" IS NULL OR "age_min" <= "age_max"
      );
  END IF;
END $$;

-- ── 4. Exact-address reveal time ──────────────────────────────────────────
ALTER TABLE "plan_location" ADD COLUMN IF NOT EXISTS "address_reveal_at" timestamptz;
