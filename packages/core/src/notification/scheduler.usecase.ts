/**
 * Notification scheduler (task #26) — event-time reminders.
 *
 * Given a plan's start time, the four canonical reminder offsets are:
 *   • 24h before  → `plan_reminder`
 *   • 3h before   → `plan_reminder`
 *   • at start    → `plan_started`
 *   • 1h after    → `plan_ended`
 *
 * The scheduler is a PURE function of (plan, now): it returns the reminders
 * that are DUE at `now` and not yet sent. It never sends anything itself — the
 * caller (a cron route or a worker) passes each due item to
 * `createNotification`, whose `dedupeKey` makes a re-run idempotent. This keeps
 * the timing logic testable without a clock or a queue.
 */

export interface SchedulablePlan {
  id: string;
  title: string;
  startsAt: number; // epoch ms
  endsAt: number | null;
  /** Recipient user ids (confirmed participants + host). */
  recipientIds: string[];
}

export type ReminderKind = "plan_reminder" | "plan_started" | "plan_ended";

export interface DueReminder {
  userId: string;
  kind: ReminderKind;
  title: string;
  body: string;
  href: string;
  dedupeKey: string;
}

const HOUR = 60 * 60 * 1000;

/** The four canonical offsets, in ms relative to `startsAt`. */
export const REMINDER_OFFSETS = {
  dayBefore: -24 * HOUR,
  threeHoursBefore: -3 * HOUR,
  atStart: 0,
  hourAfter: 1 * HOUR,
} as const;

/**
 * Reminders due at `now` for one plan. A reminder is "due" when `now` has
 * passed its fire time. The caller is expected to run this on a schedule; the
 * dedupeKey (`plan:<id>:<slot>:<userId>`) guarantees each slot fires once per
 * user even if the scheduler runs every minute.
 */
export function dueRemindersForPlan(plan: SchedulablePlan, now: number): DueReminder[] {
  const out: DueReminder[] = [];
  const href = `/plans/${plan.id}`;

  const slots: { at: number; kind: ReminderKind; slot: string; title: string; body: string }[] = [
    {
      at: plan.startsAt + REMINDER_OFFSETS.dayBefore,
      kind: "plan_reminder",
      slot: "24h",
      title: "فردا قرار داری",
      body: `«${plan.title}» فردا برگزار می‌شود`,
    },
    {
      at: plan.startsAt + REMINDER_OFFSETS.threeHoursBefore,
      kind: "plan_reminder",
      slot: "3h",
      title: "سه ساعت تا قرار",
      body: `«${plan.title}» سه ساعت دیگر شروع می‌شود`,
    },
    {
      at: plan.startsAt + REMINDER_OFFSETS.atStart,
      kind: "plan_started",
      slot: "start",
      title: "وقتش رسید",
      body: `«${plan.title}» همین حالا شروع می‌شود`,
    },
    {
      at: (plan.endsAt ?? plan.startsAt + 2 * HOUR) + REMINDER_OFFSETS.hourAfter,
      kind: "plan_ended",
      slot: "ended",
      title: "قرار تمام شد",
      body: `«${plan.title}» تمام شد؛ خاطره‌اش را ثبت کن`,
    },
  ];

  for (const s of slots) {
    if (now < s.at) continue; // not due yet
    for (const userId of plan.recipientIds) {
      out.push({
        userId,
        kind: s.kind,
        title: s.title,
        body: s.body,
        href,
        dedupeKey: `plan:${plan.id}:${s.slot}:${userId}`,
      });
    }
  }
  return out;
}
