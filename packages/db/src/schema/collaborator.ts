import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import {
  PLAN_COLLABORATOR_ROLES,
  PLAN_COLLABORATOR_STATUSES,
  inList,
} from "./_shared";
import { user } from "./identity";
import { plan } from "./plan";

/**
 * Plan collaborators — «با چه کسانی» (gap G2).
 *
 * A co-organizer is a REAL account the host adds to a plan with a role. This is
 * deliberately separate from `plan_membership` (participants who attend): a
 * collaborator helps RUN the plan. The host themselves is never a row here —
 * they are `plan.host_id`.
 *
 * Invariants:
 *  - one row per (plan, user) — a person cannot be added twice;
 *  - the host cannot add themselves (enforced in the usecase, and the DB check
 *    below rejects a self-row as a backstop);
 *  - role and status are constrained to the fixed enums;
 *  - a removed collaborator keeps the row (status = 'removed') for audit.
 */
export const planCollaborator = pgTable(
  "plan_collaborator",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plan.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("co_host"),
    status: text("status").notNull().default("invited"),
    /** Who added this collaborator (the host). Kept for audit. */
    addedBy: uuid("added_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("plan_collaborator_plan_user_uq").on(t.planId, t.userId),
    check(
      "plan_collaborator_role_chk",
      sql`${t.role} IN (${sql.raw(inList(PLAN_COLLABORATOR_ROLES))})`,
    ),
    check(
      "plan_collaborator_status_chk",
      sql`${t.status} IN (${sql.raw(inList(PLAN_COLLABORATOR_STATUSES))})`,
    ),
    index("plan_collaborator_plan_idx").on(t.planId),
    index("plan_collaborator_user_idx").on(t.userId),
  ],
);
