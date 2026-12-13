import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { DISCOUNT_KINDS, DISCOUNT_STATUSES, inList } from "./_shared";
import { user } from "./identity";
import { plan } from "./plan";

/**
 * Discount codes (owner directive 2026-12-13).
 *
 * A code reduces an order's payable amount. It is validated server-side and
 * consumed atomically; it never reserves capacity and never issues a ticket on
 * its own. Codes are plan-scoped (a code belongs to one plan) and case-
 * insensitive (stored upper-cased, unique per plan).
 *
 * Concurrency: `discount_redemption` has a unique (code_id, order_id) index so
 * a single order can never redeem the same code twice, and `used_count` is
 * incremented inside the same transaction that inserts the redemption.
 */

export const discountCode = pgTable(
  "discount_code",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    // Stored upper-cased; the host may type any case. Max 6 chars, letters /
    // digits / '.' / '_' — enforced by CHECK + the usecase.
    code: text("code").notNull(),
    kind: text("kind").notNull(),
    // percent: 1..100 ; amount: minor units (IRR) > 0
    value: integer("value").notNull(),
    // Optional cap on the absolute discount for percent codes (minor units).
    maxDiscount: bigint("max_discount", { mode: "number" }),
    // Optional minimum order amount for the code to apply (minor units).
    minOrder: bigint("min_order", { mode: "number" }).notNull().default(0),
    // Total redemptions allowed across all users (null = unlimited).
    usageLimit: integer("usage_limit"),
    // Redemptions allowed per user (null = unlimited).
    perUserLimit: integer("per_user_limit"),
    usedCount: integer("used_count").notNull().default(0),
    status: text("status").notNull().default("active"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("discount_code_plan_code_uq").on(t.planId, t.code),
    check("discount_kind_chk", sql`${t.kind} IN (${sql.raw(inList(DISCOUNT_KINDS))})`),
    check("discount_status_chk", sql`${t.status} IN (${sql.raw(inList(DISCOUNT_STATUSES))})`),
    // 1..6 chars, letters/digits/'.'/'_'
    check("discount_code_format_chk", sql`${t.code} ~ '^[A-Z0-9._]{1,6}$'`),
    check("discount_value_chk", sql`${t.value} > 0`),
    check(
      "discount_percent_range_chk",
      sql`${t.kind} <> 'percent' OR (${t.value} >= 1 AND ${t.value} <= 100)`,
    ),
    check("discount_used_chk", sql`${t.usedCount} >= 0`),
    check(
      "discount_usage_limit_chk",
      sql`${t.usageLimit} IS NULL OR ${t.usageLimit} > 0`,
    ),
    check(
      "discount_per_user_limit_chk",
      sql`${t.perUserLimit} IS NULL OR ${t.perUserLimit} > 0`,
    ),
    check(
      "discount_window_chk",
      sql`${t.startsAt} IS NULL OR ${t.expiresAt} IS NULL OR ${t.startsAt} < ${t.expiresAt}`,
    ),
    index("discount_code_plan_idx").on(t.planId),
  ],
);

/**
 * A single redemption of a code against an order. The unique (code_id,
 * order_id) index makes double-redemption of the same code on one order
 * physically impossible — the concurrency backstop.
 */
export const discountRedemption = pgTable(
  "discount_redemption",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    codeId: uuid("code_id")
      .notNull()
      .references(() => discountCode.id, { onDelete: "cascade" }),
    orderId: uuid("order_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    // The absolute amount discounted on this order (minor units).
    amount: bigint("amount", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("discount_redemption_code_order_uq").on(t.codeId, t.orderId),
    index("discount_redemption_code_user_idx").on(t.codeId, t.userId),
    check("discount_redemption_amount_chk", sql`${t.amount} >= 0`),
  ],
);
