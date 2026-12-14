-- 0036: Double-entry ledger (Phase 3).
--
-- ledger_entry = journal header (unique reference = idempotency key).
-- ledger_line  = one debit or credit against an account.
--
-- Invariants enforced at the DB layer as the final backstop:
--   - each line is exactly one-sided (debit XOR credit), non-negative;
--   - every entry balances per currency (deferred constraint trigger);
--   - entries and lines are immutable (no UPDATE/DELETE) — corrections are new
--     reversing entries, never edits.
--
-- Money is integer Rial (bigint). No floats.

CREATE TABLE IF NOT EXISTS "ledger_entry" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "reference" text NOT NULL,
  "currency" text NOT NULL DEFAULT 'IRR',
  "memo" text,
  "reverses_entry_id" uuid,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "ledger_entry_reference_uq" ON "ledger_entry" ("reference");
CREATE INDEX IF NOT EXISTS "ledger_entry_created_idx" ON "ledger_entry" ("created_at");

CREATE TABLE IF NOT EXISTS "ledger_line" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "entry_id" uuid NOT NULL REFERENCES "ledger_entry"("id") ON DELETE CASCADE,
  "account_code" text NOT NULL,
  "debit" bigint NOT NULL DEFAULT 0,
  "credit" bigint NOT NULL DEFAULT 0,
  CONSTRAINT "ledger_line_debit_chk" CHECK ("debit" >= 0),
  CONSTRAINT "ledger_line_credit_chk" CHECK ("credit" >= 0),
  CONSTRAINT "ledger_line_one_side_chk" CHECK (("debit" > 0) <> ("credit" > 0))
);

CREATE INDEX IF NOT EXISTS "ledger_line_entry_idx" ON "ledger_line" ("entry_id");
CREATE INDEX IF NOT EXISTS "ledger_line_account_idx" ON "ledger_line" ("account_code");

-- ── Balance invariant: every entry's debits equal its credits ──────────────
-- Deferred so lines can be inserted one at a time within a transaction; the
-- check runs at COMMIT and rejects an unbalanced entry.
CREATE OR REPLACE FUNCTION assert_ledger_balanced() RETURNS trigger AS $$
DECLARE
  d bigint;
  c bigint;
BEGIN
  SELECT COALESCE(SUM(debit), 0), COALESCE(SUM(credit), 0)
    INTO d, c
    FROM ledger_line
   WHERE entry_id = NEW.entry_id;
  IF d <> c THEN
    RAISE EXCEPTION 'ledger entry % is unbalanced: debit=% credit=%', NEW.entry_id, d, c;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ledger_balanced ON ledger_line;
CREATE CONSTRAINT TRIGGER trg_ledger_balanced
  AFTER INSERT ON ledger_line
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION assert_ledger_balanced();

-- ── Immutability: no UPDATE or DELETE on posted entries/lines ──────────────
CREATE OR REPLACE FUNCTION forbid_ledger_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ledger is append-only; post a reversing entry instead';
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ledger_entry_immutable ON ledger_entry;
CREATE TRIGGER trg_ledger_entry_immutable
  BEFORE UPDATE OR DELETE ON ledger_entry
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();

DROP TRIGGER IF EXISTS trg_ledger_line_immutable ON ledger_line;
CREATE TRIGGER trg_ledger_line_immutable
  BEFORE UPDATE OR DELETE ON ledger_line
  FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();
