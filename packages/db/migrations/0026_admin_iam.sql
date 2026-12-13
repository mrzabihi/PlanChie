-- 0026: Admin IAM — provision from an existing platform user + per-admin
-- permission overrides (task #27).
--
-- Additive only. The Phase-1 admin realm stays intact; this adds:
--   * admin_account.user_id      — link an admin identity to an existing `user`
--                                  (never a duplicate user record). NULL for the
--                                  bootstrap admin, which has no platform user.
--   * admin_account.temp_credential_hash — a one-time temporary credential,
--                                  stored ONLY as a hash (unrecoverable from the
--                                  DB). Cleared once the admin completes setup.
--   * status 'invited'           — provisioned but has not completed first login.
--   * admin_account_permission   — per-admin grant/revoke overrides layered on
--                                  top of the role-derived permission set, so a
--                                  new admin can start read-only and be granted
--                                  individual permissions.
-- Idempotent.

ALTER TABLE "admin_account"
  ADD COLUMN IF NOT EXISTS "user_id" uuid REFERENCES "user"("id") ON DELETE SET NULL;

ALTER TABLE "admin_account"
  ADD COLUMN IF NOT EXISTS "temp_credential_hash" text;

-- Extend the status domain to include the invited state.
ALTER TABLE "admin_account" DROP CONSTRAINT IF EXISTS "admin_account_status_chk";
ALTER TABLE "admin_account"
  ADD CONSTRAINT "admin_account_status_chk"
  CHECK ("status" IN ('invited', 'active', 'suspended'));

-- One admin identity per platform user (a user cannot be provisioned twice).
CREATE UNIQUE INDEX IF NOT EXISTS "admin_account_user_uq"
  ON "admin_account" ("user_id")
  WHERE "user_id" IS NOT NULL;

-- Per-admin permission overrides. `granted = true` adds a permission the role
-- set does not include; `granted = false` removes one the role set does include.
CREATE TABLE IF NOT EXISTS "admin_account_permission" (
  "admin_id" uuid NOT NULL REFERENCES "admin_account"("id") ON DELETE CASCADE,
  "permission_key" text NOT NULL,
  "granted" boolean NOT NULL,
  PRIMARY KEY ("admin_id", "permission_key")
);
