-- 0037: Plan collaborators — «با چه کسانی» (gap G2).
--
-- A co-organizer is a REAL account the host adds to a plan with a role. This is
-- separate from plan_membership (participants who attend): a collaborator helps
-- RUN the plan. The host is plan.host_id, never a row here.
--
-- Invariants:
--   - one row per (plan, user);
--   - role ∈ {co_host, assistant, sponsor};
--   - status ∈ {invited, accepted, declined, removed};
--   - a removed collaborator keeps the row (status='removed') for audit.

CREATE TABLE IF NOT EXISTS "plan_collaborator" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "plan_id" uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "role" text NOT NULL DEFAULT 'co_host',
  "status" text NOT NULL DEFAULT 'invited',
  "added_by" uuid NOT NULL REFERENCES "user"("id"),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "plan_collaborator_role_chk"
    CHECK ("role" IN ('co_host', 'assistant', 'sponsor')),
  CONSTRAINT "plan_collaborator_status_chk"
    CHECK ("status" IN ('invited', 'accepted', 'declined', 'removed'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "plan_collaborator_plan_user_uq"
  ON "plan_collaborator" ("plan_id", "user_id");
CREATE INDEX IF NOT EXISTS "plan_collaborator_plan_idx"
  ON "plan_collaborator" ("plan_id");
CREATE INDEX IF NOT EXISTS "plan_collaborator_user_idx"
  ON "plan_collaborator" ("user_id");
