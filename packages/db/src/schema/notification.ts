import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { inList } from "./_shared";
import { user } from "./identity";

/**
 * Notification system (task #26).
 *
 * Two tables:
 *  • `notification` — one row per recipient per event. `dedupeKey` is unique
 *    per user so a retried scheduler tick can never double-notify.
 *  • `notification_delivery` — one row per channel attempt (in_app / push /
 *    email / sms), so a failed push never loses the in-app copy and retries are
 *    idempotent per (notification, channel).
 *
 * `payload` is jsonb and MUST NOT contain secrets (invite tokens, ticket
 * credentials, national ids). It carries only what the UI needs to render.
 */

export const NOTIFICATION_KINDS = [
  "plan_invite",
  "plan_reminder",
  "plan_started",
  "plan_ended",
  "plan_cancelled",
  "membership_approved",
  "membership_rejected",
  "ticket_issued",
  "group_broadcast",
  "review_result",
  "marketing",
  "system",
] as const;

export const NOTIFICATION_CHANNELS = ["in_app", "push", "email", "sms"] as const;

export const NOTIFICATION_DELIVERY_STATUSES = [
  "pending",
  "sent",
  "failed",
  "skipped",
] as const;

export const notification = pgTable(
  "notification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    /** In-app deep link (relative path). Never an absolute external URL. */
    href: text("href"),
    /** Non-secret render data only. */
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    /** Idempotency: unique per user, so a retried tick cannot duplicate. */
    dedupeKey: text("dedupe_key").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("notification_user_dedupe_uq").on(t.userId, t.dedupeKey),
    check(
      "notification_kind_chk",
      sql`${t.kind} IN (${sql.raw(inList(NOTIFICATION_KINDS))})`,
    ),
    index("notification_user_created_idx").on(t.userId, t.createdAt),
    index("notification_user_unread_idx").on(t.userId, t.readAt),
  ],
);

export const notificationDelivery = pgTable(
  "notification_delivery",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => notification.id, { onDelete: "cascade" }),
    channel: text("channel").notNull(),
    status: text("status").notNull().default("pending"),
    attempts: text("attempts").notNull().default("0"),
    lastError: text("last_error"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("notification_delivery_uq").on(t.notificationId, t.channel),
    check(
      "notification_delivery_channel_chk",
      sql`${t.channel} IN (${sql.raw(inList(NOTIFICATION_CHANNELS))})`,
    ),
    check(
      "notification_delivery_status_chk",
      sql`${t.status} IN (${sql.raw(inList(NOTIFICATION_DELIVERY_STATUSES))})`,
    ),
    index("notification_delivery_status_idx").on(t.status),
  ],
);

/** Per-user channel preferences. Absent row = all defaults (in_app on). */
export const notificationPreference = pgTable(
  "notification_preference",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    pushEnabled: boolean("push_enabled").notNull().default(true),
    emailEnabled: boolean("email_enabled").notNull().default(false),
    smsEnabled: boolean("sms_enabled").notNull().default(false),
    // ST03: separate category toggles + quiet hours (Asia/Tehran local time).
    inviteEnabled: boolean("invite_enabled").notNull().default(true),
    scheduleChangeEnabled: boolean("schedule_change_enabled").notNull().default(true),
    marketingEnabled: boolean("marketing_enabled").notNull().default(false),
    quietHoursEnabled: boolean("quiet_hours_enabled").notNull().default(false),
    quietHoursStart: text("quiet_hours_start").notNull().default("22:00"),
    quietHoursEnd: text("quiet_hours_end").notNull().default("08:00"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);
