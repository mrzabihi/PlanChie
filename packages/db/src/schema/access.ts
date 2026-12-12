import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { plan } from "./plan";
import { user } from "./identity";

/**
 * CIMO phase 3 — ViewKey / ViewGrant: the "mysterious invitation card" access.
 * A 6-digit code (hashed, never stored raw) grants a user a one-time or
 * limited-use peek at a private/secret plan before the normal disclosure rules
 * would reveal it.
 */

export const viewKey = pgTable(
  "view_key",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    // keyHash = hash of the 6-digit code + salt; the code itself never persists.
    keyHash: text("key_hash").notNull(),
    salt: text("salt").notNull(),
    maxUses: integer("max_uses"),
    usesCount: integer("uses_count").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("view_key_uses_nonneg_chk", sql`${t.usesCount} >= 0`),
    check("view_key_max_uses_chk", sql`${t.maxUses} IS NULL OR ${t.maxUses} > 0`),
    // never over-consume
    check(
      "view_key_uses_within_max_chk",
      sql`${t.maxUses} IS NULL OR ${t.usesCount} <= ${t.maxUses}`,
    ),
    index("view_key_plan_idx").on(t.planId),
  ],
);

export const viewGrant = pgTable(
  "view_grant",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    viewKeyId: uuid("view_key_id")
      .notNull()
      .references(() => viewKey.id, { onDelete: "cascade" }),
    // nullable: a guest may be granted a view before they create an account
    userId: uuid("user_id").references(() => user.id, { onDelete: "cascade" }),
    revealedAt: timestamp("revealed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("view_grant_key_idx").on(t.viewKeyId),
    index("view_grant_user_idx").on(t.userId),
  ],
);
