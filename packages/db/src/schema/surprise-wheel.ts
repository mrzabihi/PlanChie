import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * «غافلگیرم کن» — server-authoritative weighted-random wheel (migration 0053).
 *
 * Additive tables only. The wheel is feature-flagged via `surprise_wheel_policy`
 * (enabled / emergency_stop); turning it off restores the previous discover
 * path without losing recorded gift allocations.
 *
 * Concurrency invariants:
 *  - `surprise_wheel_spin.idempotency_key` is unique → one spin per request key.
 *  - `surprise_gift_allocation.spin_id` is unique → one allocation per spin.
 *  - `surprise_gift_allocation (campaign_id, code)` is unique → one owner per code.
 *  - `surprise_wheel_report_event (spin_id, event)` is unique → re-opening a
 *    result is not a new spin.
 */

export const surpriseWheelPolicy = pgTable("surprise_wheel_policy", {
  id: text("id").primaryKey(),
  version: integer("version").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  emergencyStop: boolean("emergency_stop").notNull().default(false),
  /** Per-placement enable switches (directive §7.3 — migration 0054). */
  placements: jsonb("placements")
    .notNull()
    .default(sql`'{"home":true,"discover":true}'::jsonb`),
  /** Visual design variant: 12 segments (default) or 8 (directive §7.1). */
  design: text("design").notNull().default("twelve"),
  /** Experimental sample switch — imported samples OFF by default (§7.3). */
  includeSamples: boolean("include_samples").notNull().default(false),
  windowStartHour: integer("window_start_hour").notNull().default(9),
  windowEndHour: integer("window_end_hour").notNull().default(23),
  tz: text("tz").notNull().default("Asia/Tehran"),
  typeShares: jsonb("type_shares").notNull(),
  giftCaps: jsonb("gift_caps").notNull(),
  attemptLimits: jsonb("attempt_limits").notNull(),
  freshnessWindowHours: integer("freshness_window_hours").notNull().default(72),
  animationMs: integer("animation_ms").notNull().default(5000),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  updatedBy: text("updated_by"),
  reason: text("reason"),
});

export const surpriseWheelSpin = pgTable(
  "surprise_wheel_spin",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id"),
    idempotencyKey: text("idempotency_key").notNull(),
    policyVersion: integer("policy_version").notNull(),
    /** Which surface started the spin (appearance + analytics only, §7.3). */
    placement: text("placement").notNull().default("discover"),
    filterSummary: jsonb("filter_summary").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    revealAt: timestamp("reveal_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("pending"),
    resultType: text("result_type"),
    resultRef: text("result_ref"),
    resultPayload: jsonb("result_payload"),
    replacementReason: text("replacement_reason"),
    failureReason: text("failure_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    idemUq: uniqueIndex("surprise_wheel_spin_idem_uq").on(t.idempotencyKey),
    ownerTimeIdx: index("surprise_wheel_spin_owner_time_idx").on(t.ownerId, t.createdAt),
    revealIdx: index("surprise_wheel_spin_reveal_idx").on(t.revealAt),
  }),
);

export const surpriseWheelPriority = pgTable(
  "surprise_wheel_priority",
  {
    id: text("id").primaryKey(),
    itemType: text("item_type").notNull(),
    itemId: text("item_id").notNull(),
    multiplier: integer("multiplier").notNull().default(1),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    reason: text("reason"),
    paused: boolean("paused").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    updatedBy: text("updated_by"),
  },
  (t) => ({
    itemIdx: index("surprise_wheel_priority_item_idx").on(t.itemType, t.itemId),
  }),
);

export const surpriseGiftCampaign = pgTable("surprise_gift_campaign", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  kind: text("kind").notNull(),
  value: integer("value").notNull(),
  maxDiscount: integer("max_discount"),
  minPurchase: integer("min_purchase").notNull().default(0),
  allowedServices: jsonb("allowed_services").notNull().default(sql`'[]'::jsonb`),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  stock: integer("stock").notNull().default(0),
  remainingStock: integer("remaining_stock").notNull().default(0),
  budgetTotal: integer("budget_total").notNull().default(0),
  budgetUsed: integer("budget_used").notNull().default(0),
  budgetCost: integer("budget_cost").notNull().default(0),
  perUserCap: integer("per_user_cap").notNull().default(1),
  dailyCap: integer("daily_cap").notNull().default(1),
  status: text("status").notNull().default("paused"),
  discountCodeId: text("discount_code_id"),
  codes: jsonb("codes").notNull().default(sql`'[]'::jsonb`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const surpriseGiftAllocation = pgTable(
  "surprise_gift_allocation",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => surpriseGiftCampaign.id),
    userId: text("user_id").notNull(),
    code: text("code").notNull(),
    spinId: text("spin_id")
      .notNull()
      .references(() => surpriseWheelSpin.id),
    status: text("status").notNull().default("allocated"),
    allocatedAt: timestamp("allocated_at", { withTimezone: true }).notNull().defaultNow(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (t) => ({
    spinUq: uniqueIndex("surprise_gift_allocation_spin_uq").on(t.spinId),
    codeUq: uniqueIndex("surprise_gift_allocation_code_uq").on(t.campaignId, t.code),
    userIdx: index("surprise_gift_allocation_user_idx").on(t.userId, t.allocatedAt),
  }),
);

export const surpriseWheelReportEvent = pgTable(
  "surprise_wheel_report_event",
  {
    id: text("id").primaryKey(),
    spinId: text("spin_id")
      .notNull()
      .references(() => surpriseWheelSpin.id),
    event: text("event").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uq: uniqueIndex("surprise_wheel_report_event_uq").on(t.spinId, t.event),
  }),
);

export const surpriseWheelAudit = pgTable(
  "surprise_wheel_audit",
  {
    id: text("id").primaryKey(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    adminId: text("admin_id").notNull(),
    adminRole: text("admin_role").notNull(),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    reason: text("reason"),
    before: jsonb("before"),
    after: jsonb("after"),
    version: integer("version").notNull().default(1),
  },
  (t) => ({
    atIdx: index("surprise_wheel_audit_at_idx").on(t.at),
  }),
);
