-- 0045: Split bills («دنگ‌ها») — PR09.
--
-- A host records who paid for a plan and how the total is divided between
-- participants. Money is integer Rial (bigint). The core invariant — shares
-- sum EXACTLY to the total — is enforced by a deferred constraint trigger
-- (`assert_split_balanced`) at COMMIT, the final backstop behind the usecase.
--
-- Payment information is encrypted at rest (AES-256-GCM, fail-closed) and only
-- a masked form (`****1234`) is stored for display. A host-recorded entry is
-- always `confirmation = 'manual'` — never a gateway confirmation.
--
-- All statements are idempotent (IF NOT EXISTS / OR REPLACE) so the migration
-- is safe to re-run. No data is destroyed.

CREATE TABLE IF NOT EXISTS "split_bill" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "plan_id" uuid NOT NULL REFERENCES "plan"("id") ON DELETE CASCADE,
  "host_id" uuid NOT NULL REFERENCES "user"("id"),
  "payer_id" uuid NOT NULL REFERENCES "user"("id"),
  "total" bigint NOT NULL,
  "payment_ref_enc" text,
  "payment_ref_masked" text,
  "confirmation" text NOT NULL DEFAULT 'manual',
  "note" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT split_bill_total_chk CHECK ("total" > 0),
  CONSTRAINT split_bill_confirmation_chk CHECK ("confirmation" IN ('manual'))
);

CREATE INDEX IF NOT EXISTS "split_bill_plan_idx" ON "split_bill" ("plan_id");

CREATE TABLE IF NOT EXISTS "split_share" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "bill_id" uuid NOT NULL REFERENCES "split_bill"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "user"("id"),
  "amount" bigint NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT split_share_amount_chk CHECK ("amount" >= 0)
);

-- One share per person per bill.
CREATE UNIQUE INDEX IF NOT EXISTS "split_share_bill_user_uq"
  ON "split_share" ("bill_id", "user_id");
CREATE INDEX IF NOT EXISTS "split_share_bill_idx" ON "split_share" ("bill_id");

-- ── Balance invariant: a bill's shares sum exactly to its total ────────────
-- Deferred so shares can be inserted one at a time within a transaction; the
-- check runs at COMMIT and rejects a bill whose shares do not sum to the total.
CREATE OR REPLACE FUNCTION assert_split_balanced() RETURNS trigger AS $$
DECLARE
  s bigint;
  t bigint;
BEGIN
  SELECT COALESCE(SUM(amount), 0) INTO s FROM split_share WHERE bill_id = NEW.bill_id;
  SELECT total INTO t FROM split_bill WHERE id = NEW.bill_id;
  IF t IS NOT NULL AND s <> t THEN
    RAISE EXCEPTION 'split bill % is unbalanced: shares=% total=%', NEW.bill_id, s, t;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_split_balanced ON split_share;
CREATE CONSTRAINT TRIGGER trg_split_balanced
  AFTER INSERT OR UPDATE ON split_share
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION assert_split_balanced();
