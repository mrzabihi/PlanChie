-- 0013 — ticket occurrence-scoping + check_in dedup (CIMO phase 4).
-- A ticket now points at the specific occurrence it admits to; a separate
-- check_in table enforces one scan per ticket. Idempotent so re-running is safe.

-- 1. scope a ticket to an occurrence (nullable for legacy tickets)
ALTER TABLE "ticket" ADD COLUMN IF NOT EXISTS "occurrence_id" uuid
  REFERENCES "occurrence"("id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS ticket_occurrence_idx ON "ticket" ("occurrence_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ticket_status_chk' AND conrelid = '"ticket"'::regclass) THEN
    ALTER TABLE "ticket" ADD CONSTRAINT ticket_status_chk CHECK ("status" IN ('issued','checked_in','voided','expired'));
  END IF;
END $$;

-- 2. check_in — one scan per ticket (dedup via unique ticket_id)
CREATE TABLE IF NOT EXISTS "check_in" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "ticket_id" uuid NOT NULL REFERENCES "ticket"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "user"("id"),
  "occurrence_id" uuid REFERENCES "occurrence"("id") ON DELETE SET NULL,
  "method" text NOT NULL DEFAULT 'qr',
  "checked_in_by" uuid REFERENCES "user"("id"),
  "checked_in_at" timestamptz NOT NULL DEFAULT now()
);

-- dedup: a ticket can only be scanned in once (physically impossible to double-scan)
CREATE UNIQUE INDEX IF NOT EXISTS check_in_ticket_uq ON "check_in" ("ticket_id");

CREATE INDEX IF NOT EXISTS check_in_occurrence_idx ON "check_in" ("occurrence_id");
CREATE INDEX IF NOT EXISTS check_in_user_idx ON "check_in" ("user_id");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'check_in_method_chk' AND conrelid = '"check_in"'::regclass) THEN
    ALTER TABLE "check_in" ADD CONSTRAINT check_in_method_chk CHECK ("method" IN ('qr','manual'));
  END IF;
END $$;
