import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./identity";

/**
 * ST07 — owner-scoped search history.
 *
 * One row per recorded search. Rows are hard-deleted when the owner clears
 * their history (so cleared data can never come back) and cascade-deleted
 * with the account. Never shared across accounts on a shared device.
 */
export const userSearchHistory = pgTable(
  "user_search_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    query: text("query").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("user_search_history_user_created_idx").on(t.userId, t.createdAt)],
);
