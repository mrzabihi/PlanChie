-- 0014 — order → occurrence scoping (CIMO phase 5).
-- An order (and its seat hold) targets a specific scheduled instance, not just
-- a plan. Idempotent so re-running is safe.

ALTER TABLE "order" ADD COLUMN IF NOT EXISTS "occurrence_id" uuid
  REFERENCES "occurrence"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS order_occurrence_idx ON "order" ("occurrence_id");
