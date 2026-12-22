import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { inList, JOIN_REQUEST_STATUSES, OCCURRENCE_STATUSES } from "./_shared";
import { plan } from "./plan";
import { user } from "./identity";
import { disclosurePolicy } from "./disclosure";

/**
 * CIMO phase 2 — Occurrence: a scheduled, concrete instance of a Plan.
 *
 * A Plan is the reusable template (title/world/policy/media…); the Occurrence
 * carries what changes per instance: when (starts_at/ends_at), in which timezone,
 * how many seats, and how many are taken. One Plan → many Occurrences.
 *
 * The `plan.starts_at/ends_at/capacity` columns remain as the legacy
 * "single-occurrence fast path" (0001..0007) and are NOT dropped yet — existing
 * discovery/read-models read them. Integration to read from `occurrence` is a
 * later CD phase; this migration only adds the new tables and the plan.channel_id
 * link, idempotently.
 */

export const occurrence = pgTable(
  "occurrence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    // status machine: scheduled → open → full | in_progress → completed | cancelled
    status: text("status").notNull().default("scheduled"),

    // ── schedule ──
    timezone: text("timezone").notNull().default("Asia/Tehran"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),

    // ── capacity (mirrors plan's D5 invariants, now per-instance) ──
    capacity: integer("capacity"),
    capacityUnlimitedConfirmedBy: uuid("capacity_unlimited_confirmed_by").references(
      () => user.id,
    ),
    seatsTaken: integer("seats_taken").notNull().default(0),

    // CIMO phase 3: optional scheduled info-hiding policy (which fields reveal when)
    disclosurePolicyId: uuid("disclosure_policy_id").references(
      () => disclosurePolicy.id,
      { onDelete: "set null" },
    ),

    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    check("occurrence_status_chk", sql`${t.status} IN (${sql.raw(inList(OCCURRENCE_STATUSES))})`),
    check("occurrence_capacity_chk", sql`${t.capacity} IS NULL OR ${t.capacity} > 0`),
    check("occurrence_seats_nonneg_chk", sql`${t.seatsTaken} >= 0`),
    // I1 (per-instance): never oversell — enforced at the DB, not just code.
    check(
      "occurrence_seats_within_capacity_chk",
      sql`${t.capacity} IS NULL OR ${t.seatsTaken} <= ${t.capacity}`,
    ),
    // paid unlimited requires explicit host confirmation (mirrors plan rule)
    check(
      "occurrence_paid_unlimited_confirmed_chk",
      sql`${t.capacity} IS NOT NULL OR ${t.capacityUnlimitedConfirmedBy} IS NOT NULL`,
    ),
    // ends must be after starts when both present
    check(
      "occurrence_time_order_chk",
      sql`${t.startsAt} IS NULL OR ${t.endsAt} IS NULL OR ${t.endsAt} > ${t.startsAt}`,
    ),
    // discovery index: live/upcoming occurrences only
    index("occurrence_plan_idx").on(t.planId),
    index("occurrence_starts_idx")
      .on(t.startsAt)
      .where(sql`${t.deletedAt} IS NULL`),
    // SE06 — one live occurrence per (plan, start); duplicates are soft-deleted
    // and logged in occurrence_dedupe_log by migration 0051.
    uniqueIndex("occurrence_plan_starts_live_uq")
      .on(t.planId, t.startsAt)
      .where(sql`${t.deletedAt} IS NULL AND ${t.startsAt} IS NOT NULL`),
  ],
);

/**
 * SE06 — audit log of duplicate live occurrences merged by migration 0051.
 * The duplicate row is soft-deleted (never hard-deleted); this table records
 * which row was merged into which canonical row and the seat counts before
 * and after, so the merge can be reverted.
 */
export const occurrenceDedupeLog = pgTable(
  "occurrence_dedupe_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    duplicateId: uuid("duplicate_id").notNull(),
    canonicalId: uuid("canonical_id").notNull(),
    seatsBefore: integer("seats_before").notNull().default(0),
    seatsAfter: integer("seats_after").notNull().default(0),
    mergedAt: timestamp("merged_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("occurrence_dedupe_log_duplicate_uq").on(t.duplicateId)],
);

/**
 * CIMO phase 2 — PlanJoinRequest: a user's admission request toward one
 * occurrence. For open plans this is a direct (auto-approved) record; for
 * approval plans it is a pending request the host resolves.
 */
export const planJoinRequest = pgTable(
  "plan_join_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    occurrenceId: uuid("occurrence_id")
      .notNull()
      .references(() => occurrence.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    // role toward this occurrence (participant vs host); kept for future-proofing
    role: text("role").notNull().default("member"),
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolvedBy: uuid("resolved_by").references(() => user.id),
  },
  (t) => [
    check("join_request_status_chk", sql`${t.status} IN (${sql.raw(inList(JOIN_REQUEST_STATUSES))})`),
    // a user may hold at most one *active* (pending) request per occurrence
    uniqueIndex("join_request_one_pending_uq")
      .on(t.occurrenceId, t.userId)
      .where(sql`${t.status} = 'pending'`),
    index("join_request_occurrence_idx").on(t.occurrenceId),
    index("join_request_user_idx").on(t.userId),
  ],
);
