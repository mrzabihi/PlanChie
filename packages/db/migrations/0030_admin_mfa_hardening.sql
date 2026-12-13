-- 0030: Admin MFA hardening (CTO audit SEC-H1, SEC-H2).
--
-- Adds the columns needed for TOTP replay protection and recovery codes:
--   * admin_account.last_totp_step — highest accepted RFC 6238 step; a code whose
--     step is <= this value is rejected, so a captured code cannot be replayed
--     inside its ~90s window.
--   * admin_recovery_code — single-use recovery codes (hashed at rest), so an
--     admin who loses their authenticator is not permanently locked out.
--
-- Additive and idempotent. No existing data is modified.

ALTER TABLE "admin_account"
  ADD COLUMN IF NOT EXISTS "last_totp_step" bigint;

CREATE TABLE IF NOT EXISTS "admin_recovery_code" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "admin_id" uuid NOT NULL REFERENCES "admin_account"("id") ON DELETE CASCADE,
  -- SHA-256 of the normalized code; the plaintext is shown to the admin once.
  "code_hash" text NOT NULL,
  "used_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);

-- A given code hash is unique per admin (no duplicate issuance).
CREATE UNIQUE INDEX IF NOT EXISTS "admin_recovery_code_admin_hash_uq"
  ON "admin_recovery_code" ("admin_id", "code_hash");

-- Fast lookup of an admin's unused codes.
CREATE INDEX IF NOT EXISTS "admin_recovery_code_admin_used_idx"
  ON "admin_recovery_code" ("admin_id", "used_at");
