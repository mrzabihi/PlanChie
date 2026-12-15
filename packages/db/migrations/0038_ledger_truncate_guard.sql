-- 0038 — close the TRUNCATE hole in the ledger's append-only guarantee.
--
-- Migration 0036 added BEFORE UPDATE OR DELETE row triggers on ledger_entry and
-- ledger_line, but PostgreSQL never fires row-level triggers on TRUNCATE. Anyone
-- with TRUNCATE on those tables could therefore wipe the entire legal journal in
-- one statement with no exception. These statement-level BEFORE TRUNCATE
-- triggers reuse the same forbid_ledger_mutation() function so the journal is
-- genuinely append-only.

DROP TRIGGER IF EXISTS trg_ledger_entry_no_truncate ON ledger_entry;
CREATE TRIGGER trg_ledger_entry_no_truncate
  BEFORE TRUNCATE ON ledger_entry
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_ledger_mutation();

DROP TRIGGER IF EXISTS trg_ledger_line_no_truncate ON ledger_line;
CREATE TRIGGER trg_ledger_line_no_truncate
  BEFORE TRUNCATE ON ledger_line
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_ledger_mutation();
