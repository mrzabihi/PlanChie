-- 0018 — invite + invite_access_grant (JTBD J2): mysterious invitation card.
-- invite.id is an un-guessable 128-bit token (text PK), the only thing in the
-- URL. Password stored as Argon2id/scrypt hash only; grants store the SHA-256
-- of an opaque token (raw token lives only in the browser cookie). Idempotent.

CREATE TABLE IF NOT EXISTS "invite" (
  "id" text PRIMARY KEY,
  "plan_id" uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "teaser" text NOT NULL DEFAULT 'یه دعوت منتظرته',
  "password_hash" text,
  "cover_url" text,
  "start_at" timestamptz,
  "end_at" timestamptz,
  "location_summary" text,
  "status" text NOT NULL DEFAULT 'active',
  "expires_at" timestamptz,
  "max_uses" integer,
  "uses_count" integer NOT NULL DEFAULT 0,
  "created_by" uuid NOT NULL REFERENCES "user"("id"),
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS invite_plan_idx ON "invite" ("plan_id");
CREATE INDEX IF NOT EXISTS invite_created_by_idx ON "invite" ("created_by");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invite_status_chk' AND conrelid = '"invite"'::regclass) THEN
    ALTER TABLE "invite" ADD CONSTRAINT invite_status_chk CHECK ("status" IN ('active', 'cancelled'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invite_uses_nonneg_chk' AND conrelid = '"invite"'::regclass) THEN
    ALTER TABLE "invite" ADD CONSTRAINT invite_uses_nonneg_chk CHECK ("uses_count" >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invite_max_uses_chk' AND conrelid = '"invite"'::regclass) THEN
    ALTER TABLE "invite" ADD CONSTRAINT invite_max_uses_chk CHECK ("max_uses" IS NULL OR "max_uses" > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'invite_uses_within_max_chk' AND conrelid = '"invite"'::regclass) THEN
    ALTER TABLE "invite" ADD CONSTRAINT invite_uses_within_max_chk CHECK ("max_uses" IS NULL OR "uses_count" <= "max_uses");
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "invite_access_grant" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "invite_id" text NOT NULL REFERENCES "invite"("id") ON DELETE CASCADE,
  "grant_token_hash" text NOT NULL UNIQUE,
  "expires_at" timestamptz NOT NULL,
  "revoked_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS invite_grant_invite_idx ON "invite_access_grant" ("invite_id");
CREATE INDEX IF NOT EXISTS invite_grant_token_hash_idx ON "invite_access_grant" ("grant_token_hash");
