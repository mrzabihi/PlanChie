-- D08 — add-to-plan: trace a plan stop back to the discovery record it came
-- from (event / plan / venue) and make the write idempotent.
--
-- Additive + idempotent: safe to re-run. Existing stops keep NULL source
-- columns and are unaffected.
--
-- Revert (run in this order):
--   DROP INDEX IF EXISTS "plan_stop_source_uq";
--   ALTER TABLE "plan_stop" DROP COLUMN IF EXISTS "plan_version";
--   ALTER TABLE "plan_stop" DROP COLUMN IF EXISTS "venue_id";
--   ALTER TABLE "plan_stop" DROP COLUMN IF EXISTS "occurrence_id";
--   ALTER TABLE "plan_stop" DROP COLUMN IF EXISTS "source_id";
--   ALTER TABLE "plan_stop" DROP COLUMN IF EXISTS "source_kind";
--
-- Conflict report (run BEFORE applying; no rows are deleted):
--   -- duplicate sourced stops that would violate the new unique index:
--   SELECT plan_id, source_kind, source_id, occurrence_id, count(*)
--   FROM plan_stop
--   WHERE source_id IS NOT NULL
--   GROUP BY 1,2,3,4 HAVING count(*) > 1;

ALTER TABLE "plan_stop" ADD COLUMN IF NOT EXISTS "source_kind" text;
--> statement-breakpoint
ALTER TABLE "plan_stop" ADD COLUMN IF NOT EXISTS "source_id" text;
--> statement-breakpoint
ALTER TABLE "plan_stop" ADD COLUMN IF NOT EXISTS "occurrence_id" text;
--> statement-breakpoint
ALTER TABLE "plan_stop" ADD COLUMN IF NOT EXISTS "venue_id" text;
--> statement-breakpoint
ALTER TABLE "plan_stop" ADD COLUMN IF NOT EXISTS "plan_version" integer;
--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "plan_stop_source_uq"
  ON "plan_stop" ("plan_id", "source_kind", "source_id", "occurrence_id")
  WHERE "source_id" IS NOT NULL;
