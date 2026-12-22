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
import {
  INVITATION_SCOPES,
  MEMBERSHIP_SOURCES,
  MEMBERSHIP_STATUSES,
  inList,
} from "./_shared";
import { user } from "./identity";
import { plan } from "./plan";

/**
 * Membership & Invitation context.
 * I2: one active membership per (plan, user) — partial unique index.
 * I3: paid membership requires a paid/fulfilled order (enforced by trigger in migration).
 */

export const planMembership = pgTable(
  "plan_membership",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    role: text("role").notNull().default("participant"), // participant | co_host | host
    status: text("status").notNull().default("requested"),
    source: text("source").notNull().default("open"),
    compedReason: text("comped_reason"),
    // I3: link to the order that paid for this membership (null for free)
    orderId: uuid("order_id"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [
    check("membership_status_chk", sql`${t.status} IN (${sql.raw(inList(MEMBERSHIP_STATUSES))})`),
    check("membership_source_chk", sql`${t.source} IN (${sql.raw(inList(MEMBERSHIP_SOURCES))})`),
    check(
      "membership_comped_reason_chk",
      sql`${t.source} <> 'comped' OR ${t.compedReason} IS NOT NULL`,
    ),
    // I2: one active membership per (plan, user, role) — PS04 allows a host to
    // also be a participant on the same plan (two rows, different roles) while
    // still rejecting a duplicate of the same role.
    uniqueIndex("membership_one_active")
      .on(t.planId, t.userId, t.role)
      .where(
        sql`${t.status} NOT IN ('cancelled','refunded','rejected','withdrawn','expired')`,
      ),
    index("membership_plan_idx").on(t.planId),
    index("membership_user_idx").on(t.userId),
  ],
);

export const invitation = pgTable(
  "invitation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => user.id),
    tokenHash: text("token_hash").notNull(),
    scope: text("scope").notNull().default("join"),
    maxUses: integer("max_uses").notNull().default(1),
    usesCount: integer("uses_count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("invitation_token_uq").on(t.tokenHash),
    check("invitation_scope_chk", sql`${t.scope} IN (${sql.raw(inList(INVITATION_SCOPES))})`),
    check("invitation_uses_chk", sql`${t.usesCount} <= ${t.maxUses}`),
    index("invitation_plan_idx").on(t.planId),
  ],
);

export const inviteSession = pgTable(
  "invite_session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    invitationId: uuid("invitation_id")
      .notNull()
      .references(() => invitation.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    sessionHash: text("session_hash").notNull(),
    scope: text("scope").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("invite_session_hash_uq").on(t.sessionHash),
    index("invite_session_plan_idx")
      .on(t.planId)
      .where(sql`${t.revokedAt} IS NULL`),
  ],
);
