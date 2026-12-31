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
  PLAN_SCOPES,
  PLAN_STATUSES,
  PLAN_TIMINGS,
  PRICE_MODELS,
  VISIBILITIES,
  inList,
} from "./_shared";
import { user } from "./identity";
import { magazineArticle } from "./magazine";
import { channel } from "./channel";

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
    // CIMO phase 2: optional owning Channel (a plan may live under a channel,
    // e.g. «کانال رفقای پنجشنبه»). NULL = a standalone, channel-less plan.
    channelId: uuid("channel_id").references(() => channel.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    // CIMO phase 6: normalized (half-space/Arabic → Persian) title for fuzzy search
    searchNormal: text("search_normal"),
    description: text("description"),
    world: text("world"), // one of 7 fixed Worlds (D9)
    tags: text("tags").array(),
    // Sticker artwork (J1–J4): the user's explicit image choice for this plan's
    // cover. One of {kind:"auto"|"sticker"|"upload"|"none", id?, version?, key?}.
    // NULL = auto (deterministic topic→world→neutral, resolved at render time).
    // Binary never lives here — only the reference; see @planchie/core artwork.
    artChoice: jsonb("art_choice"),

    // ── independent axes ──
    deliveryMode: text("delivery_mode").notNull().default("onsite"),
    visibility: text("visibility").notNull().default("public"),
    priceModel: text("price_model").notNull().default("free"),
    joinPolicy: text("join_policy").notNull().default("open"),
    hostModel: text("host_model").notNull().default("individual"),
    status: text("status").notNull().default("draft"),
    // 0004: timing — moment (happening now) vs schedule (planned ahead)
    timing: text("timing").notNull().default("schedule"),
    // 0004: scope — who the plan is for
    scope: text("scope").notNull().default("group"),
    // 0006: magazine attribution — the article this plan was created from
    sourceArticleId: uuid("source_article_id").references(() => magazineArticle.id),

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

    // ── online / hybrid access (owner directive 2026-12-13) ──
    // The meeting/broadcast link for online & hybrid plans. Hidden from the
    // public read-model until `meetingLinkRevealAt` (or, when null, until the
    // plan starts). Never returned to an unauthorized viewer.
    meetingLink: text("meeting_link"),
    meetingLinkRevealAt: timestamp("meeting_link_reveal_at", { withTimezone: true }),

    // ── policy ──
    showParticipants: boolean("show_participants").notNull().default(false), // D7
    agePolicy: jsonb("age_policy"),
    accessibility: jsonb("accessibility"),
    // Age & physical requirements (owner directive 2026-12-13). Nullable so an
    // existing plan is unaffected; shown before signup and on the ticket.
    ageMin: integer("age_min"),
    ageMax: integer("age_max"),
    requiresGuardian: boolean("requires_guardian").notNull().default(false),
    physicalLevel: text("physical_level"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    // R2: set once on publish (state machine §1); never overwritten
    publishedAt: timestamp("published_at", { withTimezone: true }),
    // Editorial review (R2/#30): latest curator feedback shown to the host
    // when a plan is sent back for revision (needs_revision).
    reviewNote: text("review_note"),
    // Wizard resume (Phase 1): the last step the host reached (0–4), so a
    // resumed draft returns to where they left off. NULL = start at step 0.
    draftStep: integer("draft_step"),
  },
  (t) => [
    check("plan_delivery_chk", sql`${t.deliveryMode} IN (${sql.raw(inList(DELIVERY_MODES))})`),
    check("plan_visibility_chk", sql`${t.visibility} IN (${sql.raw(inList(VISIBILITIES))})`),
    check("plan_price_chk", sql`${t.priceModel} IN (${sql.raw(inList(PRICE_MODELS))})`),
    check("plan_join_chk", sql`${t.joinPolicy} IN (${sql.raw(inList(JOIN_POLICIES))})`),
    check("plan_host_chk", sql`${t.hostModel} IN (${sql.raw(inList(HOST_MODELS))})`),
    check("plan_status_chk", sql`${t.status} IN (${sql.raw(inList(PLAN_STATUSES))})`),
    check("plan_timing_chk", sql`${t.timing} IN (${sql.raw(inList(PLAN_TIMINGS))})`),
    check("plan_scope_chk", sql`${t.scope} IN (${sql.raw(inList(PLAN_SCOPES))})`),
    // A personal (self) plan cannot sell public tickets — it must become a
    // group/community/tribe plan first (domain rule, product-architecture §3).
    check(
      "plan_self_no_public_ticket_chk",
      sql`NOT (${t.scope} = 'self' AND ${t.visibility} = 'public' AND ${t.priceModel} = 'paid')`,
    ),
    // R2: published_at is set exactly when the plan is at/past published.
    // Post-publication lifecycle includes cancelled (once live) and archived;
    // pre-publication statuses (draft/pending_review/needs_revision/approved/
    // rejected) carry a NULL published_at.
    check(
      "plan_published_at_chk",
      sql`(${t.status} IN ('published','full','in_progress','completed','cancelled','archived')) = (${t.publishedAt} IS NOT NULL)`,
    ),
    check("plan_capacity_chk", sql`${t.capacity} IS NULL OR ${t.capacity} > 0`),
    check("plan_seats_nonneg_chk", sql`${t.seatsTaken} >= 0`),
    // Wizard resume: draft_step is a 0-based index into the five wizard steps.
    check("plan_draft_step_chk", sql`${t.draftStep} IS NULL OR (${t.draftStep} >= 0 AND ${t.draftStep} <= 4)`),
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
    index("plan_channel_idx").on(t.channelId),
  ],
);

export const planLocation = pgTable("plan_location", {
  planId: uuid("plan_id")
    .primaryKey()
    .references(() => plan.id, { onDelete: "cascade" }),
  // exact address hidden until permitted (field filter in DTO)
  addressExact: text("address_exact"),
  addressBand: text("address_band"),
  // When the exact address becomes visible to an authorized viewer. Null means
  // "reveal at plan start". Enforced server-side in the read-model, never by a
  // browser timer (owner directive 2026-12-13).
  addressRevealAt: timestamp("address_reveal_at", { withTimezone: true }),
  lat: numeric("lat", { precision: 9, scale: 6 }),
  lng: numeric("lng", { precision: 9, scale: 6 }),
  venueName: text("venue_name"),
});

/**
 * Place — a reusable, named location, INDEPENDENT of any single plan's
 * coordinates (product-architecture: one place can host many plans).
 * Private places (home, personal spots) are owner-scoped and never exposed
 * to users without permission.
 */
export const place = pgTable(
  "place",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("custom"), // home | work | cafe | venue | outdoor | custom
    city: text("city"),
    addressBand: text("address_band"),
    addressExact: text("address_exact"),
    lat: numeric("lat", { precision: 9, scale: 6 }),
    lng: numeric("lng", { precision: 9, scale: 6 }),
    isPublic: boolean("is_public").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("place_owner_idx").on(t.ownerId),
    index("place_city_idx").on(t.city),
    check("place_public_no_exact_chk", sql`${t.isPublic} = false OR ${t.addressExact} IS NULL`),
  ],
);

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
    // D08 — source reference so a stop can be traced back to the discovery
    // record it came from (event / plan / venue) and a source change is
    // detectable. Nullable: a hand-written stop has no source.
    sourceKind: text("source_kind"),
    sourceId: text("source_id"),
    occurrenceId: text("occurrence_id"),
    venueId: text("venue_id"),
    // D08 — the plan version the stop was added against (optimistic check).
    planVersion: integer("plan_version"),
  },
  (t) => [
    index("plan_stop_plan_idx").on(t.planId, t.orderIndex),
    // D08 — idempotency: one stop per (plan, source kind, source id, occurrence).
    uniqueIndex("plan_stop_source_uq")
      .on(t.planId, t.sourceKind, t.sourceId, t.occurrenceId)
      .where(sql`${t.sourceId} IS NOT NULL`),
  ],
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
