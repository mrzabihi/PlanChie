import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./identity";
import { plan } from "./plan";

/**
 * PR11 — social relations and saved plans.
 *
 * `social_connection` is one row per unordered pair of accounts: a friend
 * request (pending) that becomes a friendship (accepted) or is declined. The
 * pair is unique regardless of direction (expression index on least/greatest),
 * a self-connection is rejected by a check constraint, and both FKs cascade
 * with the account. Social connection is opt-in and mutual-consent
 * (non-negotiable #11): a friendship exists only after the addressee accepts.
 *
 * `saved_item` is an owner-scoped bookmark of a plan: one row per
 * (owner, plan), unique so saving is idempotent, both FKs cascade.
 */
export const socialConnection = pgTable(
  "social_connection",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requesterId: uuid("requester_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    addresseeId: uuid("addressee_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("social_connection_pair_uq").on(
      sql`least(${t.requesterId}, ${t.addresseeId})`,
      sql`greatest(${t.requesterId}, ${t.addresseeId})`,
    ),
    index("social_connection_requester_idx").on(t.requesterId),
    index("social_connection_addressee_idx").on(t.addresseeId),
    check("social_connection_pair_not_self_chk", sql`${t.requesterId} <> ${t.addresseeId}`),
    check(
      "social_connection_status_chk",
      sql`${t.status} in ('pending', 'accepted', 'declined')`,
    ),
  ],
);

export const savedItem = pgTable(
  "saved_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("saved_item_owner_plan_uq").on(t.ownerId, t.planId),
    index("saved_item_owner_idx").on(t.ownerId),
  ],
);
