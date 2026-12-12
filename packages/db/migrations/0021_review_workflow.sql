-- 0021: editorial review workflow (#30) + curator category scoping (SE01)
-- Idempotent: safe to re-run.

-- ── 1. plan status: add needs_revision + approved ─────────────────────────
ALTER TABLE "plan" DROP CONSTRAINT IF EXISTS plan_status_chk;
ALTER TABLE "plan"
  ADD CONSTRAINT plan_status_chk
  CHECK (status IN ('draft', 'pending_review', 'needs_revision', 'approved',
                    'published', 'rejected', 'full', 'in_progress', 'completed',
                    'cancelled', 'archived'));

-- ── 2. published_at: cancelled (once live) + archived are post-publication ──
-- (D4: pre-publication abandonment is a soft delete, so `cancelled` is only
--  reachable from a live plan and therefore always carries published_at.)
ALTER TABLE "plan" DROP CONSTRAINT IF EXISTS plan_published_at_chk;
ALTER TABLE "plan"
  ADD CONSTRAINT plan_published_at_chk
  CHECK ((status IN ('published','full','in_progress','completed','cancelled','archived'))
           = (published_at IS NOT NULL));

-- ── 3. curator feedback (shown to the host on needs_revision) ─────────────
ALTER TABLE "plan" ADD COLUMN IF NOT EXISTS review_note text;

-- ── 4. curator category scoping (SE01): NULL = reviews everything ─────────
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS review_worlds text[];
