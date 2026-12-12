-- 0006 — plan.source_article_id: magazine content → plan attribution.
-- Part of the magazine vertical slice (PlanChie-Magazine-CLI.md §5, §12).
-- Idempotent so re-running is safe.

ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS source_article_id uuid REFERENCES "magazine_article" ("id");

CREATE INDEX IF NOT EXISTS plan_source_article_idx
  ON "plan" ("source_article_id")
  WHERE "source_article_id" IS NOT NULL;