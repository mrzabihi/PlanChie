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
import { DEVICE_PLATFORMS, inList } from "./_shared";
import { user } from "./identity";

/**
 * CIMO phase 6 — DeviceSubscription: a Web Push subscription (VAPID).
 * p256dh/auth are the client's encryption keys; the endpoint is unique.
 * A subscription may exist before login (userId nullable) and is attached on
 * sign-in.
 */

export const deviceSubscription = pgTable(
  "device_subscription",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => user.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    platform: text("platform"),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("device_subscription_endpoint_uq").on(t.endpoint),
    check(
      "device_subscription_platform_chk",
      sql`${t.platform} IS NULL OR ${t.platform} IN (${sql.raw(inList(DEVICE_PLATFORMS))})`,
    ),
    index("device_subscription_user_idx").on(t.userId),
  ],
);
