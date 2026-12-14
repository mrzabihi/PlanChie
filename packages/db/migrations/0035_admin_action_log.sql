-- 0035: Append-only admin action audit log (Phase 2, P2.3).
--
-- Every state-changing admin action (plan review, user suspend, role change,
-- approval decision, …) writes one immutable row here: who, what, when, which
-- entity, and the before/after snapshots. This is the authoritative business
-- audit trail, distinct from admin_security_event (auth lifecycle).
--
-- APPEND-ONLY: core exposes no update/delete path. The app role should be
-- granted INSERT + SELECT only on this table in production (see the ops note in
-- docs/decisions/ADR-0017-admin-action-audit.md).

CREATE TABLE IF NOT EXISTS "admin_action_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "admin_id" uuid REFERENCES "admin_account"("id") ON DELETE SET NULL,
  "action" text NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" text,
  "before" jsonb,
  "after" jsonb,
  "reason" text,
  "approval_id" uuid REFERENCES "admin_approval_request"("id") ON DELETE SET NULL,
  "ip_hash" text,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "admin_action_log_admin_idx" ON "admin_action_log" ("admin_id");
CREATE INDEX IF NOT EXISTS "admin_action_log_entity_idx" ON "admin_action_log" ("entity_type", "entity_id");
CREATE INDEX IF NOT EXISTS "admin_action_log_created_idx" ON "admin_action_log" ("created_at");
CREATE INDEX IF NOT EXISTS "admin_action_log_action_idx" ON "admin_action_log" ("action");
