import { index, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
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
