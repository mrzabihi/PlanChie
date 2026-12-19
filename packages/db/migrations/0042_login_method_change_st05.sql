-- ST05 — secure login-method change.
--
-- Changing the identifier a user signs in with (phone or email) is a
-- security-sensitive action: it requires a fresh identity proof for the
-- current identifier AND a one-time code confirmed at the NEW destination.
-- These two columns record the last change for audit without storing raw PII:
-- `previous_identifier_hash` is the HMAC of the replaced identifier and
-- `identifier_changed_at` is when the change happened.
--
-- Idempotent: safe to re-run.

ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS "previous_identifier_hash" text,
  ADD COLUMN IF NOT EXISTS "identifier_changed_at" timestamp with time zone;
