-- 0012 — disclosure_policy + disclosure_release (CIMO phase 3): scheduled
-- info-hiding. A policy maps fields → reveal rules; visibility is computed in
-- the read-model DTO, releases are logged (non-reversible). Idempotent.

-- 1. policy + release tables
CREATE TABLE IF NOT EXISTS "disclosure_policy" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" text,
  "rules" jsonb NOT NULL,
  "before_start_delta_hours" integer NOT NULL DEFAULT 24,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "deleted_at" timestamptz
);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'disclosure_delta_chk' AND conrelid = '"disclosure_policy"'::regclass) THEN
    ALTER TABLE "disclosure_policy" ADD CONSTRAINT disclosure_delta_chk CHECK ("before_start_delta_hours" >= 0);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "disclosure_release" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "policy_id" uuid NOT NULL REFERENCES "disclosure_policy"("id") ON DELETE CASCADE,
  "field" text NOT NULL,
  "user_id" uuid REFERENCES "user"("id") ON DELETE CASCADE,
  "revealed_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS disclosure_release_policy_idx ON "disclosure_release" ("policy_id");
CREATE INDEX IF NOT EXISTS disclosure_release_field_idx ON "disclosure_release" ("field");

-- 2. attach a policy to an occurrence (nullable — most occurrences are public)
ALTER TABLE "occurrence" ADD COLUMN IF NOT EXISTS "disclosure_policy_id" uuid
  REFERENCES "disclosure_policy"("id") ON DELETE SET NULL;
