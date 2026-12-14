-- 0034: Maker-checker approval requests (Phase 2).
--
-- A sensitive action (money / membership / permission / suspension) is not
-- applied by the admin who requests it — a SECOND, distinct admin must approve.
-- This table is the durable two-person-rule record.
--
-- Lifecycle: pending -> approved | rejected | expired.
-- The maker and checker MUST differ (CHECK constraint). Requests expire so a
-- stale approval cannot be applied much later.
--
-- Additive and idempotent; no existing data is modified.

CREATE TABLE IF NOT EXISTS "admin_approval_request" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "permission" text NOT NULL,
  "action" text NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" text,
  "payload" jsonb NOT NULL,
  "reason" text NOT NULL,
  "status" text NOT NULL DEFAULT 'pending',
  "maker_admin_id" uuid NOT NULL REFERENCES "admin_account"("id") ON DELETE RESTRICT,
  "checker_admin_id" uuid REFERENCES "admin_account"("id") ON DELETE RESTRICT,
  "result" jsonb,
  "checker_note" text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "decided_at" timestamp with time zone,
  "expires_at" timestamp with time zone NOT NULL,
  CONSTRAINT "admin_approval_status_chk"
    CHECK ("status" IN ('pending', 'approved', 'rejected', 'expired')),
  CONSTRAINT "admin_approval_distinct_chk"
    CHECK ("checker_admin_id" IS NULL OR "checker_admin_id" <> "maker_admin_id")
);

CREATE INDEX IF NOT EXISTS "admin_approval_status_idx"
  ON "admin_approval_request" ("status", "created_at");
CREATE INDEX IF NOT EXISTS "admin_approval_maker_idx"
  ON "admin_approval_request" ("maker_admin_id");
CREATE INDEX IF NOT EXISTS "admin_approval_entity_idx"
  ON "admin_approval_request" ("entity_type", "entity_id");
