import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./identity";
import { plan } from "./plan";

/**
 * Passport context — J4 (ثبت و بازگشت): the experience passport with one ink
 * stamp per attended experience.
 *
 * Invariant enforced at the schema level: the (user_id, plan_id) primary key
 * guarantees at most ONE stamp per (user, experience) — a double "stamp it"
 * tap can never create a second row (the core use-case is idempotent too).
 *
 * Privacy by default: this table is only ever read scoped to its owner
 * (`user_id = $owner`) and is never part of any public read path.
 */
export const passportStamp = pgTable(
  "passport_stamp",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    // Denormalized at earn time so the book doesn't re-join plan history
    // (and the stamp keeps its world even if the plan is later deleted).
    world: text("world"),
    earnedAt: timestamp("earned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.planId] }),
    index("passport_stamp_user_idx").on(t.userId),
  ],
);

/**
 * Vintage passport stamps (owner directive 2026-12-14) — the 30-stamp set.
 *
 * `passport_issued_stamp` is the durable issuance ledger. Each row is one
 * earned catalog stamp (PC-001 … PC-030) for one user, with the server-assigned
 * serial + issuance time + the real source event. The unique (user_id,
 * stamp_id) index makes issuance idempotent: a retried webhook/request can
 * never create a duplicate stamp.
 *
 * `passport_page` records the page a stamp lives on. The 10-stamps-per-page
 * rule is enforced by the issuance usecase inside a transaction; the
 * (user_id, page_no) unique index prevents a duplicate page, and the
 * (user_id, page_no, slot) unique index prevents two stamps sharing a slot.
 */
export const passportIssuedStamp = pgTable(
  "passport_issued_stamp",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Catalog stamp id, e.g. "PC-001". */
    stampId: text("stamp_id").notNull(),
    /** Server-assigned serial, 6 digits, e.g. "000184". */
    serial: text("serial").notNull(),
    /** The real event/source that triggered issuance. */
    source: text("source").notNull(),
    /** The plan/experience this stamp is tied to, when applicable. */
    planId: uuid("plan_id").references(() => plan.id, { onDelete: "set null" }),
    /** Allowed location label (city), when known. */
    city: text("city"),
    /** 1-based page number this stamp lives on. */
    pageNo: integer("page_no").notNull(),
    /** 0-based slot within the page (0–9). */
    slot: integer("slot").notNull(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Idempotency: one issuance per (user, stamp).
    uniqueIndex("passport_issued_stamp_user_stamp_uq").on(t.userId, t.stampId),
    // No two stamps share a page slot.
    uniqueIndex("passport_issued_stamp_slot_uq").on(t.userId, t.pageNo, t.slot),
    index("passport_issued_stamp_user_idx").on(t.userId),
    check("passport_issued_stamp_slot_chk", sql`${t.slot} >= 0 AND ${t.slot} < 10`),
    check("passport_issued_stamp_page_chk", sql`${t.pageNo} >= 1`),
  ],
);

/**
 * A page of the passport book. Created atomically when the previous page is
 * full (the 11th stamp). The (user_id, page_no) unique index prevents a
 * duplicate page on retry.
 */
export const passportPage = pgTable(
  "passport_page",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    pageNo: integer("page_no").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("passport_page_user_page_uq").on(t.userId, t.pageNo),
    check("passport_page_no_chk", sql`${t.pageNo} >= 1`),
  ],
);

/**
 * PS05 — self-reported experience claim (the «این تجربه رو انجام دادی؟» answer).
 *
 * One row per (user, experience) while the claim is active. The partial unique
 * index `experience_claim_active_uq` (status <> 'revoked') is the DB-level
 * de-dup backstop: two clicks or two devices can never create two active
 * claims for the same (user, plan). A revoked claim frees the slot so the
 * member can answer again later.
 *
 * The experience end time, the confirmation time, the source, and the stamp
 * template version are kept as SEPARATE columns (delivery doc §5.2) — the
 * claim never rewrites the experience's own time.
 *
 * Self-declaration alone creates no reward, financial proof, or settlement:
 * this table has no money columns and no ledger/order reference.
 */
export const experienceClaim = pgTable(
  "experience_claim",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    /** Optional occurrence id (CIMO) — validated by the use-case. */
    occurrenceId: text("occurrence_id"),
    /** earned | skipped | deferred | revoked */
    status: text("status").notNull().default("deferred"),
    /** self_reported | host_confirmed */
    source: text("source").notNull().default("self_reported"),
    /** Stamp template version at confirmation time (separate from times). */
    stampVersion: integer("stamp_version").notNull().default(1),
    /** The experience's own end time, copied from the plan at decision time. */
    experienceEndsAt: timestamp("experience_ends_at", { withTimezone: true }),
    /** When the member confirmed the experience (earned). */
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    /** When the member revoked the stamp. */
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("experience_claim_active_uq")
      .on(t.userId, t.planId)
      .where(sql`${t.status} <> 'revoked'`),
    uniqueIndex("experience_claim_occurrence_uq")
      .on(t.userId, t.occurrenceId)
      .where(sql`${t.occurrenceId} IS NOT NULL AND ${t.status} <> 'revoked'`),
    index("experience_claim_user_idx").on(t.userId),
    check(
      "experience_claim_status_chk",
      sql`${t.status} IN ('earned','skipped','deferred','revoked')`,
    ),
    check(
      "experience_claim_source_chk",
      sql`${t.source} IN ('self_reported','host_confirmed')`,
    ),
    check("experience_claim_stamp_version_chk", sql`${t.stampVersion} >= 1`),
  ],
);


/**
 * PS07 — «یک یادگاری را امن به اشتراک بگذارم».
 *
 * A share link is an un-guessable token whose SHA-256 is the only thing stored
 * (token_hash). The card is a REDACTED snapshot built from an explicit
 * allowlist — never invite data, birth date, QR, exact address, phone, email,
 * or national id. Revoking sets revoked_at; a revoked link is rejected.
 */
export const passportShare = pgTable(
  "passport_share",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    /** Explicit allowlist of card fields the owner chose to expose. */
    allowlist: jsonb("allowlist").notNull(),
    /** Redacted card snapshot (allowlisted fields only). */
    card: jsonb("card").notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("passport_share_token_hash_uq").on(t.tokenHash),
    index("passport_share_user_idx").on(t.userId),
    index("passport_share_plan_idx").on(t.planId),
  ],
);
