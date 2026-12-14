import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Double-entry ledger (Phase 3).
 *
 * `ledger_entry` is the journal header (one per business event, unique
 * reference = idempotency key). `ledger_line` is one debit or credit against an
 * account. Invariants:
 *   - every entry's lines balance per currency (enforced by the usecase AND a
 *     deferred constraint trigger in the migration);
 *   - entries are immutable — corrections are new reversing entries;
 *   - `reference` is unique so a retried event cannot double-post.
 *
 * Money is integer Rial (bigint). No floats.
 */

export const ledgerEntry = pgTable(
  "ledger_entry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Unique business reference — the idempotency key. */
    reference: text("reference").notNull(),
    currency: text("currency").notNull().default("IRR"),
    memo: text("memo"),
    /** The entry this one reverses, if it is a reversal. */
    reversesEntryId: uuid("reverses_entry_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("ledger_entry_reference_uq").on(t.reference),
    index("ledger_entry_created_idx").on(t.createdAt),
  ],
);

export const ledgerLine = pgTable(
  "ledger_line",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entryId: uuid("entry_id")
      .notNull()
      .references(() => ledgerEntry.id, { onDelete: "cascade" }),
    accountCode: text("account_code").notNull(),
    debit: bigint("debit", { mode: "number" }).notNull().default(0),
    credit: bigint("credit", { mode: "number" }).notNull().default(0),
  },
  (t) => [
    check("ledger_line_debit_chk", sql`${t.debit} >= 0`),
    check("ledger_line_credit_chk", sql`${t.credit} >= 0`),
    // exactly one side is positive
    check("ledger_line_one_side_chk", sql`(${t.debit} > 0) <> (${t.credit} > 0)`),
    index("ledger_line_entry_idx").on(t.entryId),
    index("ledger_line_account_idx").on(t.accountCode),
  ],
);
