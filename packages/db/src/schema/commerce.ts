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
import { CHECK_IN_METHODS, ORDER_STATUSES, TICKET_STATUSES, inList } from "./_shared";
import { user } from "./identity";
import { plan } from "./plan";
import { occurrence } from "./occurrence";

/**
 * Commerce context — Order, Payment, Ticket.
 * I8: paid membership only after server-side verified payment.
 * Idempotency: order.idempotency_key unique; payment.provider_reference unique.
 * Capacity: holds consume seats (seats_taken incremented on hold).
 */

export const order = pgTable(
  "order",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id),
    // CIMO phase 5: an order (and its seat hold) is occurrence-scoped. Nullable
    // for legacy plan-scoped orders.
    occurrenceId: uuid("occurrence_id").references(() => occurrence.id, {
      onDelete: "set null",
    }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    priceTierId: uuid("price_tier_id"),
    status: text("status").notNull().default("created"),
    amount: bigint("amount", { mode: "number" }).notNull(),
    currency: text("currency").notNull().default("IRR"),
    feeAmount: bigint("fee_amount", { mode: "number" }).notNull().default(0),
    taxAmount: bigint("tax_amount", { mode: "number" }).notNull().default(0),
    idempotencyKey: text("idempotency_key").notNull(),
    holdExpiresAt: timestamp("hold_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("order_status_chk", sql`${t.status} IN (${sql.raw(inList(ORDER_STATUSES))})`),
    check("order_amount_chk", sql`${t.amount} >= 0`),
    uniqueIndex("order_idempotency_uq").on(t.idempotencyKey),
    index("order_user_idx").on(t.userId),
    index("order_plan_status_idx").on(t.planId, t.status),
    // live holds (incl. reconciliation_required) for capacity + reaper
    index("order_live_holds_idx")
      .on(t.planId, t.holdExpiresAt)
      .where(sql`${t.status} IN ('held','awaiting_payment','reconciliation_required')`),
    // occurrence-scoped holds (CIMO phase 5) for per-instance seat reaper
    index("order_occurrence_idx").on(t.occurrenceId),
    // composite FK target: tier must belong to the same plan
    // (enforced via FK in migration; drizzle composite FK declared there)
  ],
);

export const payment = pgTable(
  "payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    amount: bigint("amount", { mode: "number" }).notNull(),
    currency: text("currency").notNull().default("IRR"),
    provider: text("provider").notNull(),
    providerReference: text("provider_reference").notNull(),
    status: text("status").notNull().default("pending"),
    // server-side verification only — a browser redirect is not proof
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    refundedAmount: bigint("refunded_amount", { mode: "number" }).notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("payment_provider_ref_uq").on(t.providerReference),
    index("payment_order_idx").on(t.orderId),
    check("payment_amount_chk", sql`${t.amount} >= 0`),
  ],
);

export const ticket = pgTable(
  "ticket",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // free plans have no ticket; ticket.order_id nullable
    orderId: uuid("order_id").references(() => order.id, { onDelete: "set null" }),
    membershipId: uuid("membership_id").notNull(),
    // CIMO phase 4: the specific scheduled instance this ticket admits to.
    // Nullable for legacy plan/membership-scoped tickets.
    occurrenceId: uuid("occurrence_id").references(() => occurrence.id, {
      onDelete: "set null",
    }),
    credentialHash: text("credential_hash").notNull(),
    // Ed25519 signed credential for offline check-in
    signedCredential: text("signed_credential").notNull(),
    status: text("status").notNull().default("issued"),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("ticket_membership_uq").on(t.membershipId),
    uniqueIndex("ticket_credential_hash_uq").on(t.credentialHash),
    check("ticket_status_chk", sql`${t.status} IN (${sql.raw(inList(TICKET_STATUSES))})`),
    index("ticket_occurrence_idx").on(t.occurrenceId),
  ],
);

/**
 * CIMO phase 4 — CheckIn: one scan per ticket, de-duplicated at the DB.
 * The unique ticketId index makes a double-scan physically impossible.
 */
export const checkIn = pgTable(
  "check_in",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => ticket.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    occurrenceId: uuid("occurrence_id").references(() => occurrence.id, {
      onDelete: "set null",
    }),
    method: text("method").notNull().default("qr"),
    checkedInBy: uuid("checked_in_by").references(() => user.id),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // dedup: a ticket can only be scanned in once
    uniqueIndex("check_in_ticket_uq").on(t.ticketId),
    check("check_in_method_chk", sql`${t.method} IN (${sql.raw(inList(CHECK_IN_METHODS))})`),
    index("check_in_occurrence_idx").on(t.occurrenceId),
    index("check_in_user_idx").on(t.userId),
  ],
);
