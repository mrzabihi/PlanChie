/**
 * Reminder runner (ST03) — turns the pure scheduler into queued notifications.
 *
 * `dueRemindersForPlan` is a pure function of (plan, now). This runner is the
 * caller the scheduler docstring promised: it loads the plans whose reminder
 * window is live, computes the due reminders for each, and hands every one to
 * `createNotification` (whose `dedupeKey` makes a re-run idempotent).
 *
 * Invoked by the `CRON_SECRET`-guarded cron route together with the delivery
 * worker, so a single tick both queues due reminders and drains pending
 * external deliveries.
 */
import { and, eq, gte, inArray, isNotNull, isNull, lte } from "drizzle-orm";
import { db, plan as planTable, planMembership as planMembershipTable } from "@planchie/db";
import { isDevNoDbMode } from "../dev-mode";
import { devListAllPlans } from "../plan/dev-store";
import { devListMembershipsForPlan } from "../plan/membership.dev-store";
import { createNotification } from "./notification.usecase";
import { dueRemindersForPlan, type SchedulablePlan } from "./scheduler.usecase";

export interface ReminderRunResult {
  plans: number;
  queued: number;
  created: number;
}

/** Plan statuses that still receive reminders. */
const REMINDABLE_STATUSES = ["published", "full", "in_progress", "completed"] as const;

/** Membership statuses that count as a confirmed participant. */
const CONFIRMED_MEMBERSHIP_STATUSES = ["confirmed", "checked_in", "attended"] as const;

const HOUR = 60 * 60 * 1000;
/** Only plans whose reminder window is live are scanned (bounded query). */
const WINDOW_BEFORE_MS = 48 * HOUR;
const WINDOW_AFTER_MS = 25 * HOUR;

function toSchedulable(
  id: string,
  title: string,
  startsAt: number,
  endsAt: number | null,
  hostId: string,
  memberIds: string[],
): SchedulablePlan {
  const recipients = new Set<string>([hostId, ...memberIds]);
  return { id, title, startsAt, endsAt, recipientIds: [...recipients] };
}

/**
 * Queue every reminder that is due at `now`. Idempotent: the dedupeKey
 * (`plan:<id>:<slot>:<userId>`) means a second run creates nothing new.
 */
export async function runDueReminders(now: number = Date.now()): Promise<ReminderRunResult> {
  const result: ReminderRunResult = { plans: 0, queued: 0, created: 0 };

  if (isDevNoDbMode()) {
    for (const p of devListAllPlans()) {
      if (p.deletedAt !== null) continue;
      if (!(REMINDABLE_STATUSES as readonly string[]).includes(p.status)) continue;
      if (!p.startsAt) continue;
      const startsAt = Date.parse(p.startsAt);
      if (Number.isNaN(startsAt)) continue;
      if (startsAt < now - WINDOW_BEFORE_MS || startsAt > now + WINDOW_AFTER_MS) continue;
      const endsAt = p.endsAt ? Date.parse(p.endsAt) : null;
      const memberIds = devListMembershipsForPlan(p.id)
        .filter((m) => (CONFIRMED_MEMBERSHIP_STATUSES as readonly string[]).includes(m.status))
        .map((m) => m.userId);
      const schedulable = toSchedulable(
        p.id,
        p.title,
        startsAt,
        endsAt !== null && !Number.isNaN(endsAt) ? endsAt : null,
        p.hostId,
        memberIds,
      );
      result.plans++;
      for (const r of dueRemindersForPlan(schedulable, now)) {
        result.queued++;
        const { created } = await createNotification({
          userId: r.userId,
          kind: r.kind,
          title: r.title,
          body: r.body,
          href: r.href,
          dedupeKey: r.dedupeKey,
          channels: ["in_app", "push", "email", "sms"],
        });
        if (created) result.created++;
      }
    }
    return result;
  }

  // ── Production (DB) path ──────────────────────────────────────────────
  const from = new Date(now - WINDOW_BEFORE_MS);
  const to = new Date(now + WINDOW_AFTER_MS);
  const plans = await db
    .select({
      id: planTable.id,
      title: planTable.title,
      hostId: planTable.hostId,
      startsAt: planTable.startsAt,
      endsAt: planTable.endsAt,
    })
    .from(planTable)
    .where(
      and(
        isNull(planTable.deletedAt),
        isNotNull(planTable.startsAt),
        gte(planTable.startsAt, from),
        lte(planTable.startsAt, to),
        inArray(planTable.status, [...REMINDABLE_STATUSES]),
      ),
    );

  if (plans.length === 0) return result;

  const planIds = plans.map((p) => p.id);
  const memberships = await db
    .select({ planId: planMembershipTable.planId, userId: planMembershipTable.userId })
    .from(planMembershipTable)
    .where(
      and(
        inArray(planMembershipTable.planId, planIds),
        inArray(planMembershipTable.status, [...CONFIRMED_MEMBERSHIP_STATUSES]),
      ),
    );
  const membersByPlan = new Map<string, string[]>();
  for (const m of memberships) {
    const list = membersByPlan.get(m.planId) ?? [];
    list.push(m.userId);
    membersByPlan.set(m.planId, list);
  }

  for (const p of plans) {
    if (!p.startsAt) continue;
    const schedulable = toSchedulable(
      p.id,
      p.title,
      p.startsAt.getTime(),
      p.endsAt ? p.endsAt.getTime() : null,
      p.hostId,
      membersByPlan.get(p.id) ?? [],
    );
    result.plans++;
    for (const r of dueRemindersForPlan(schedulable, now)) {
      result.queued++;
      const { created } = await createNotification({
        userId: r.userId,
        kind: r.kind,
        title: r.title,
        body: r.body,
        href: r.href,
        dedupeKey: r.dedupeKey,
        channels: ["in_app", "push", "email", "sms"],
      });
      if (created) result.created++;
    }
  }
  return result;
}
