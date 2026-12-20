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
import { SPLIT_CONFIRMATIONS, inList } from "./_shared";
import { user } from "./identity";
import { plan } from "./plan";

/**
 * PR09 — Split bills («دنگ‌ها»).
 *
 * A host records who paid for a plan and how the total is divided between
 * participants. Money is integer Rial (bigint). The core invariant — shares
 * sum EXACTLY to the total — is enforced by a deferred constraint trigger
 * (`assert_split_balanced`) at COMMIT, the final backstop behind the usecase.
 *
 * Payment information is encrypted at rest (AES-256-GCM, fail-closed) and only
 * a masked form (`****1234`) is stored for display. A host-recorded entry is
 * always `confirmation = 'manual'` — never a gateway confirmation.
 */

export const splitBill = pgTable(
  "split_bill",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    hostId: uuid("host_id")
      .notNull()
      .references(() => user.id),
    payerId: uuid("payer_id")
      .notNull()
      .references(() => user.id),
    // Integer Rial.
    total: bigint("total", { mode: "number" }).notNull(),
    // AES-256-GCM ciphertext of the payment reference; never returned in a view.
    paymentRefEnc: text("payment_ref_enc"),
    // Masked display form (e.g. `****1234`).
    paymentRefMasked: text("payment_ref_masked"),
    confirmation: text("confirmation").notNull().default("manual"),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("split_bill_plan_idx").on(t.planId),
    check("split_bill_total_chk", sql`${t.total} > 0`),
    check(
      "split_bill_confirmation_chk",
      sql`${t.confirmation} IN (${sql.raw(inList(SPLIT_CONFIRMATIONS))})`,
    ),
  ],
);

export const splitShare = pgTable(
  "split_share",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => splitBill.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    // Integer Rial.
    amount: bigint("amount", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("split_share_bill_user_uq").on(t.billId, t.userId),
    index("split_share_bill_idx").on(t.billId),
    check("split_share_amount_chk", sql`${t.amount} >= 0`),
  ],
);
