import { index, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./identity";

/**
 * Profile status stamp — the small blue-ink «آماده به کار» (ready) stamp that
 * appears on the passport once the owner's profile reaches 100% completion,
 * even with zero experiences.
 *
 * Idempotency: the (user_id, stamp_type) primary key guarantees at most ONE
 * row per stamp type per user, so re-reaching 100% (e.g. after editing then
 * re-completing) never creates a duplicate stamp. `first_completed_at` records
 * the one-time moment the profile first became complete.
 *
 * Privacy: owner-scoped reads only; never part of a public read path.
 */
export const profileStatusStamp = pgTable(
  "profile_status_stamp",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** e.g. "ready" for «آماده به کار». */
    stampType: text("stamp_type").notNull(),
    /** The one-time moment the profile first reached 100% completion. */
    firstCompletedAt: timestamp("first_completed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.stampType] }),
    index("profile_status_stamp_user_idx").on(t.userId),
  ],
);
