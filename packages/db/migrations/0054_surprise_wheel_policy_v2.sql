-- «غافلگیرم کن» — policy v2 columns (directive §7.1/§7.3).
--
-- Additive + idempotent: safe to re-run. Existing rows keep safe defaults:
-- both placements on, 12-segment design, imported samples OFF, and spins
-- recorded before this migration are attributed to the discover placement.
--
-- Revert (run in this order):
--   ALTER TABLE "surprise_wheel_spin" DROP COLUMN IF EXISTS "placement";
--   ALTER TABLE "surprise_wheel_policy" DROP COLUMN IF EXISTS "include_samples";
--   ALTER TABLE "surprise_wheel_policy" DROP COLUMN IF EXISTS "design";
--   ALTER TABLE "surprise_wheel_policy" DROP COLUMN IF EXISTS "placements";
--
-- Conflict report (run BEFORE applying; no rows are deleted):
--   -- rows whose placement is outside the allowed set (should be 0):
--   SELECT placement, count(*) FROM surprise_wheel_spin
--   GROUP BY 1 HAVING placement NOT IN ('home','discover');
--   -- policies whose design is outside the allowed set (should be 0):
--   SELECT design, count(*) FROM surprise_wheel_policy
--   GROUP BY 1 HAVING design NOT IN ('twelve','eight');

ALTER TABLE "surprise_wheel_policy"
  ADD COLUMN IF NOT EXISTS "placements" jsonb NOT NULL DEFAULT '{"home":true,"discover":true}'::jsonb;
--> statement-breakpoint
ALTER TABLE "surprise_wheel_policy"
  ADD COLUMN IF NOT EXISTS "design" text NOT NULL DEFAULT 'twelve';
--> statement-breakpoint
ALTER TABLE "surprise_wheel_policy"
  ADD COLUMN IF NOT EXISTS "include_samples" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE "surprise_wheel_spin"
  ADD COLUMN IF NOT EXISTS "placement" text NOT NULL DEFAULT 'discover';
--> statement-breakpoint
