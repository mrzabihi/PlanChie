import { sql } from "drizzle-orm";
import { check, index, pgTable, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { user } from "./identity";

/**
 * ST09 — owner-scoped block list.
 *
 * One row per (blocker, blocked) pair. A blocked user is hidden from the
 * blocker's people search and collaborator picker. Un-blocking is a hard
 * DELETE of the row and deliberately does NOT restore any membership,
 * friendship, or collaborator relationship — those must be re-established
 * with fresh consent.
 *
 * Both FKs cascade with the account so a deleted account leaves no orphan
 * block rows. A self-block is rejected by the check constraint.
 */
export const blockedUser = pgTable(
  "blocked_user",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("blocked_user_pair_uq").on(t.blockerId, t.blockedId),
    index("blocked_user_blocker_idx").on(t.blockerId),
    check("blocked_user_pair_not_self_chk", sql`${t.blockerId} <> ${t.blockedId}`),
  ],
);
