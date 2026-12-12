import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./identity";

/**
 * CIMO phase 3 — DisclosurePolicy / DisclosureRelease: scheduled info-hiding.
 *
 * A policy maps each field (title/cover/date/exact_time/exact_address/
 * meeting_link/qr) to a reveal rule (immediate / before_start / after_approval /
 * after_payment). The *actual* visibility is computed in the read-model DTO
 * (never trust a raw column), but a policy is attached to an occurrence and
 * its releases are logged (non-reversible) for audit.
 */

export const disclosurePolicy = pgTable(
  "disclosure_policy",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name"),
    // { "title": "immediate", "exact_address": "after_approval", ... }
    rules: jsonb("rules").notNull(),
    // how long before starts_at the "before_start" rule flips (hours)
    beforeStartDeltaHours: integer("before_start_delta_hours").notNull().default(24),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [check("disclosure_delta_chk", sql`${t.beforeStartDeltaHours} >= 0`)],
);

export const disclosureRelease = pgTable(
  "disclosure_release",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    policyId: uuid("policy_id")
      .notNull()
      .references(() => disclosurePolicy.id, { onDelete: "cascade" }),
    field: text("field").notNull(),
    // nullable: a release can be logged for an anonymous viewer
    userId: uuid("user_id").references(() => user.id, { onDelete: "cascade" }),
    revealedAt: timestamp("revealed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("disclosure_release_policy_idx").on(t.policyId),
    index("disclosure_release_field_idx").on(t.field),
  ],
);
