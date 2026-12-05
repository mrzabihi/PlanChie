import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  DELIVERY_MODES,
  HOST_MODELS,
  JOIN_POLICIES,
  PLAN_STATUSES,
  PRICE_MODELS,
  VISIBILITIES,
  inList,
} from "./_shared";
import { user } from "./identity";

/**
 * Plan context — the central entity.
 * Seven independent axes (all 12 combinations valid):
 *   delivery_mode, visibility, price_model, join_policy, host_model, status, format.
 * Capacity: seats_taken counter is the source of truth (holds consume seats).
 */

export const plan = pgTable(
  "plan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    hostId: uuid("host_id")
      .notNull()
      .references(() => user.id),
    title: text("title").notNull(),
    description: text("description"),
    world: text("world"), // one of 7 fixed Worlds (D9)
    tags: text("tags").array(),

    // ── independent axes ──
    deliveryMode: text("delivery_mode").notNull().default("onsite"),
    visibility: text("visibility").notNull().default("public"),
    priceModel: text("price_model").notNull().default("free"),
    joinPolicy: text("join_policy").notNull().default("open"),
    hostModel: text("host_model").notNull().default("individual"),
    status: text("status").notNull().default("draft"),

    // ── capacity (D5) ──
    capacity: integer("capacity"),
    capacityUnlimitedConfirmedBy: uuid("capacity_unlimited_confirmed_by").references(
      () => user.id,
    ),
    seatsTaken: integer("seats_taken").notNull().default(0),

    // ── time ──
    timezone: text("timezone").notNull().default("Asia/Tehran"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),

    // ── policy ──
    showParticipants: boolean("show_participants").notNull().default(false), // D7
    agePolicy: jsonb("age_policy"),
    accessibility: jsonb("accessibility"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    // R2: set once on publish (state machine §1); never overwritten
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    check("plan_delivery_chk", sql`${t.deliveryMode} IN (${sql.raw(inList(DELIVERY_MODES))})`),
    check("plan_visibility_chk", sql`${t.visibility} IN (${sql.raw(inList(VISIBILITIES))})`),
    check("plan_price_chk", sql`${t.priceModel} IN (${sql.raw(inList(PRICE_MODELS))})`),
    check("plan_join_chk", sql`${t.joinPolicy} IN (${sql.raw(inList(JOIN_POLICIES))})`),
    check("plan_host_chk", sql`${t.hostModel} IN (${sql.raw(inList(HOST_MODELS))})`),
    check("plan_status_chk", sql`${t.status} IN (${sql.raw(inList(PLAN_STATUSES))})`),
    // R2: published_at is set exactly when the plan is published (or past it)
    check(
      "plan_published_at_chk",
      sql`(${t.status} IN ('published','full','in_progress','completed')) = (${t.publishedAt} IS NOT NULL)`,
    ),
    check("plan_capacity_chk", sql`${t.capacity} IS NULL OR ${t.capacity} > 0`),
    check("plan_seats_nonneg_chk", sql`${t.seatsTaken} >= 0`),
    // I1: never oversell
    check(
      "plan_seats_within_capacity_chk",
      sql`${t.capacity} IS NULL OR ${t.seatsTaken} <= ${t.capacity}`,
    ),
    // D5: paid unlimited requires explicit host confirmation
    check(
      "plan_paid_unlimited_confirmed_chk",
      sql`NOT (${t.priceModel} = 'paid' AND ${t.capacity} IS NULL) OR ${t.capacityUnlimitedConfirmedBy} IS NOT NULL`,
    ),
    // Discover index: public + published only
    index("plan_public_published_idx")
      .on(t.startsAt)
      .where(sql`${t.visibility} = 'public' AND ${t.status} = 'published' AND ${t.deletedAt} IS NULL`),
    index("plan_host_idx").on(t.hostId),
  ],
);

export const planLocation = pgTable("plan_location", {
  planId: uuid("plan_id")
    .primaryKey()
    .references(() => plan.id, { onDelete: "cascade" }),
  // exact address hidden until permitted (field filter in DTO)
  addressExact: text("address_exact"),
  addressBand: text("address_band"),
  lat: numeric("lat", { precision: 9, scale: 6 }),
  lng: numeric("lng", { precision: 9, scale: 6 }),
  venueName: text("venue_name"),
});

export const planStop = pgTable(
  "plan_stop",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull().default(0),
    title: text("title").notNull(),
    description: text("description"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    durationMinutes: integer("duration_minutes"),
  },
  (t) => [index("plan_stop_plan_idx").on(t.planId, t.orderIndex)],
);

export const priceTier = pgTable(
  "price_tier",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    currency: text("currency").notNull().default("IRR"),
    capacityAllocation: integer("capacity_allocation"),
    description: text("description"),
    orderIndex: integer("order_index").notNull().default(0),
  },
  (t) => [
    check("price_tier_amount_chk", sql`${t.amount} >= 0`),
    // composite key target for order FK
    uniqueIndex("price_tier_id_plan_uq").on(t.id, t.planId),
  ],
);

/**
 * R2 (SAFE-001): base report — a member or rate-limited guest flags a plan.
 * Moderation queue itself is R6; R2 only records the report honestly.
 */
export const report = pgTable(
  "report",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reporterId: uuid("reporter_id").references(() => user.id),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    details: text("details"),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("report_status_chk", sql`${t.status} IN ('open', 'reviewing', 'resolved', 'dismissed')`),
    index("report_plan_idx").on(t.planId),
    index("report_status_idx").on(t.status),
  ],
);
