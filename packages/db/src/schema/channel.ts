import { sql } from "drizzle-orm";
import {
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  CHANNEL_JOIN_POLICIES,
  CHANNEL_MEMBER_ROLES,
  CHANNEL_MEMBER_STATUSES,
  CHANNEL_STATUSES,
  CHANNEL_VISIBILITIES,
  inList,
} from "./_shared";
import { user } from "./identity";

/**
 * Channel context (CIMO phase 1) — a permanent collection / organizer.
 * Channel is distinct from Plan: a channel hosts many plans (the "کانال رفقای
 * پنجشنبه" example), while a plan is a single experience template.
 *
 * Invariants:
 *   - handle is globally unique (also distinct from user handles in app layer).
 *   - one active membership per (channel, user).
 *   - at least one owner is enforced at the usecase layer (not SQL).
 */

export const channel = pgTable(
  "channel",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    handle: text("handle").notNull(),
    name: text("name").notNull(),
    // CIMO phase 6: normalized name for fuzzy search
    nameNormal: text("name_normal"),
    description: text("description"),
    // Group emblem (J1–J4): explicit user image choice for this channel's badge.
    // Same shape/semantics as plan.art_choice — NULL = auto emblem.
    artChoice: jsonb("art_choice"),
    visibility: text("visibility").notNull().default("public"),
    joinPolicy: text("join_policy").notNull().default("open"),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("channel_handle_uq").on(t.handle),
    check(
      "channel_visibility_chk",
      sql`${t.visibility} IN (${sql.raw(inList(CHANNEL_VISIBILITIES))})`,
    ),
    check(
      "channel_join_chk",
      sql`${t.joinPolicy} IN (${sql.raw(inList(CHANNEL_JOIN_POLICIES))})`,
    ),
    check("channel_status_chk", sql`${t.status} IN (${sql.raw(inList(CHANNEL_STATUSES))})`),
    index("channel_owner_idx").on(t.ownerId),
  ],
);

export const channelMember = pgTable(
  "channel_member",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channel.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    role: text("role").notNull().default("member"),
    status: text("status").notNull().default("active"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    leftAt: timestamp("left_at", { withTimezone: true }),
  },
  (t) => [
    check("channel_member_role_chk", sql`${t.role} IN (${sql.raw(inList(CHANNEL_MEMBER_ROLES))})`),
    check(
      "channel_member_status_chk",
      sql`${t.status} IN (${sql.raw(inList(CHANNEL_MEMBER_STATUSES))})`,
    ),
    // one active/invited membership per (channel, user)
    uniqueIndex("channel_member_one_active")
      .on(t.channelId, t.userId)
      .where(sql`${t.status} IN ('active','invited')`),
    index("channel_member_user_idx").on(t.userId),
  ],
);
