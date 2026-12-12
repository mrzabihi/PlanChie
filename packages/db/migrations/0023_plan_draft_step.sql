-- 0023: wizard resume — persist the last reached step on a draft plan.
-- Phase 1 of the redesign epic (docs/redesign/IMPLEMENTATION_PLAN.md §3).
-- Idempotent: safe to re-run, follows the journal convention.

ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS draft_step INTEGER;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'plan_draft_step_chk') THEN
    ALTER TABLE "plan" ADD CONSTRAINT plan_draft_step_chk
      CHECK (draft_step IS NULL OR (draft_step >= 0 AND draft_step <= 4));
  END IF;
END $$;
