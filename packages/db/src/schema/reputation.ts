import { sql } from "drizzle-orm";
import {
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
import { RATING_STATUSES, RATING_SOURCES, inList } from "./_shared";
import { user } from "./identity";
import { plan } from "./plan";
import { occurrence } from "./occurrence";
import { channel } from "./channel";

/**
 * Reputation (redesign epic Phase 2) — THREE INDEPENDENT identities.
 *
 * The owner's mandate: experience quality, organizer credibility, and group
 * social quality are separate aggregates and are NEVER merged into one
 * ambiguous score. Each lives in its own table with its own dimensions.
 *
 * Shared rules (non-negotiable #5 + #7):
 *   - Eligibility is only after SERVER-VERIFIED participation/attendance
 *     (a membership in checked_in/attended). A bare link view never qualifies.
 *   - Every row carries source + checked_at + confidence (no fabricated data).
 *   - Moderation: status starts `pending`; a curator approves/rejects/flags.
 *   - No public feed that leaks private-plan attendance — reads are scoped.
 *
 * Dimensions are stored as a validated `scores` jsonb (each 1–5) plus an
 * `overall` integer, so the shape can evolve without a migration per field.
 */

const ratingColumns = {
  id: uuid("id").primaryKey().defaultRandom(),
  raterId: uuid("rater_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  /** Per-dimension scores, each 1–5 (shape validated in the domain layer). */
  scores: jsonb("scores").notNull(),
  /** Overall 1–5 for this identity. */
  overall: integer("overall").notNull(),
  comment: text("comment"),
  status: text("status").notNull().default("pending"),
  /** How eligibility was established — only verified attendance is allowed. */
  source: text("source").notNull().default("verified_attendance"),
  /** When the server verified the rater's participation. */
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  /** Confidence 0–1 in the rating's provenance (1 = fully verified). */
  confidence: numeric("confidence", { precision: 3, scale: 2 }).notNull().default("1.00"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
} as const;

const ratingChecks = (t: {
  overall: unknown;
  status: unknown;
  source: unknown;
  confidence: unknown;
}) => [
  check("overall_chk", sql`${t.overall} >= 1 AND ${t.overall} <= 5`),
  check("status_chk", sql`${t.status} IN (${sql.raw(inList(RATING_STATUSES))})`),
  check("source_chk", sql`${t.source} IN (${sql.raw(inList(RATING_SOURCES))})`),
  check("confidence_chk", sql`${t.confidence} >= 0 AND ${t.confidence} <= 1`),
];

/** Identity 1 — کیفیت خود تجربه. Target: the plan (and optionally an occurrence). */
export const experienceRating = pgTable(
  "experience_rating",
  {
    ...ratingColumns,
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    occurrenceId: uuid("occurrence_id").references(() => occurrence.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    // one rating per (rater, plan) — a second submit updates, never duplicates
    uniqueIndex("experience_rating_rater_plan_uq").on(t.raterId, t.planId),
    index("experience_rating_plan_idx").on(t.planId),
    index("experience_rating_status_idx").on(t.status),
    ...ratingChecks(t),
  ],
);

/** Identity 2 — اعتبار برگزارکننده. Target: the host/organizer (a user). */
export const organizerRating = pgTable(
  "organizer_rating",
  {
    ...ratingColumns,
    organizerId: uuid("organizer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The plan the rating was earned through (context, not the target). */
    planId: uuid("plan_id").references(() => plan.id, { onDelete: "set null" }),
    occurrenceId: uuid("occurrence_id").references(() => occurrence.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    uniqueIndex("organizer_rating_rater_organizer_plan_uq").on(
      t.raterId,
      t.organizerId,
      t.planId,
    ),
    index("organizer_rating_organizer_idx").on(t.organizerId),
    index("organizer_rating_status_idx").on(t.status),
    ...ratingChecks(t),
  ],
);

/** Identity 3 — کیفیت تجربهٔ اجتماعی گروه. Target: the group (channel). */
export const groupRating = pgTable(
  "group_rating",
  {
    ...ratingColumns,
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channel.id, { onDelete: "cascade" }),
    /** The plan the rating was earned through (context, not the target). */
    planId: uuid("plan_id").references(() => plan.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("group_rating_rater_channel_plan_uq").on(t.raterId, t.channelId, t.planId),
    index("group_rating_channel_idx").on(t.channelId),
    index("group_rating_status_idx").on(t.status),
    ...ratingChecks(t),
  ],
);
