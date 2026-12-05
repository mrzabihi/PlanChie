-- R2 — Create & Publish Onsite
-- Idempotent so re-running is safe.

-- ── 1. published_at (state machine §1: set once on publish) ────────────────
ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS published_at timestamptz;

-- published_at must be present exactly when the plan is at/past published.
-- Existing rows: drafts have NULL (correct); anything already published gets backfilled.
DO $$
BEGIN
  UPDATE "plan"
     SET published_at = updated_at
   WHERE status IN ('published','full','in_progress','completed')
     AND published_at IS NULL;
END $$;

ALTER TABLE "plan" DROP CONSTRAINT IF EXISTS plan_published_at_chk;
ALTER TABLE "plan"
  ADD CONSTRAINT plan_published_at_chk
  CHECK ((status IN ('published','full','in_progress','completed')) = (published_at IS NOT NULL));

-- ── 2. user role (D11: curator reviews public plans) ───────────────────────
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'user';
ALTER TABLE "user" DROP CONSTRAINT IF EXISTS user_role_chk;
ALTER TABLE "user"
  ADD CONSTRAINT user_role_chk CHECK (role IN ('user', 'curator', 'admin'));

-- ── 3. report (SAFE-001: base report) ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS "report" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "reporter_id" uuid REFERENCES "user"("id"),
  "plan_id" uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "reason" text NOT NULL,
  "details" text,
  "status" text NOT NULL DEFAULT 'open',
  "created_at" timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE "report" DROP CONSTRAINT IF EXISTS report_status_chk;
ALTER TABLE "report"
  ADD CONSTRAINT report_status_chk
  CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed'));

CREATE INDEX IF NOT EXISTS report_plan_idx ON "report" (plan_id);
CREATE INDEX IF NOT EXISTS report_status_idx ON "report" (status);
