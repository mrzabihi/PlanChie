/**
 * Notification delivery policy (ST03) — pure, dependency-free.
 *
 * Decides whether a notification of a given kind may be delivered on an
 * external channel (push/email/sms) for a user's preference at a given time.
 * In-app notifications are always recorded; these rules only gate the
 * out-of-app fan-out so a muted category or quiet hours never loses the
 * in-app copy.
 *
 * Kept free of node/db imports so it is safe to import from a client bundle
 * and trivially unit-testable.
 */

export type NotificationCategoryGroup = "invite" | "schedule" | "marketing" | "other";

export interface DeliveryPreference {
  pushEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  inviteEnabled: boolean;
  scheduleChangeEnabled: boolean;
  marketingEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

export const QUIET_HOURS_DEFAULT = {
  enabled: false,
  start: "22:00",
  end: "08:00",
} as const;

/** HH:MM in 24-hour form, 00:00–23:59. */
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidQuietTime(value: string): boolean {
  return TIME_RE.test(value);
}

/** Parse "HH:MM" into minutes since midnight. Returns null when invalid. */
export function parseQuietTime(value: string): number | null {
  if (!TIME_RE.test(value)) return null;
  const [h, m] = value.split(":");
  return Number(h) * 60 + Number(m);
}

/**
 * Map a notification kind to the preference group that controls it.
 * Invites, schedule changes and marketing each have their own toggle; every
 * other kind (membership decisions, tickets, review results, system) is
 * always allowed.
 */
export function categoryGroupForKind(kind: string): NotificationCategoryGroup {
  switch (kind) {
    case "plan_invite":
      return "invite";
    case "plan_reminder":
    case "plan_started":
    case "plan_ended":
    case "plan_cancelled":
      return "schedule";
    case "marketing":
      return "marketing";
    default:
      return "other";
  }
}

/** Whether the user's category toggles allow this kind at all. */
export function isKindAllowedByPreference(
  kind: string,
  pref: Pick<DeliveryPreference, "inviteEnabled" | "scheduleChangeEnabled" | "marketingEnabled">,
): boolean {
  switch (categoryGroupForKind(kind)) {
    case "invite":
      return pref.inviteEnabled;
    case "schedule":
      return pref.scheduleChangeEnabled;
    case "marketing":
      return pref.marketingEnabled;
    default:
      return true;
  }
}

/**
 * Kinds that are time-critical and must bypass quiet hours: a plan starting
 * right now or being cancelled is actionable immediately.
 */
export function isUrgentKind(kind: string): boolean {
  return kind === "plan_started" || kind === "plan_cancelled" || kind === "system";
}

/**
 * Local minutes-since-midnight for `now` in the given IANA time zone.
 * Falls back to UTC when the runtime lacks the zone.
 */
export function localMinutesOfDay(now: Date, timeZone = "Asia/Tehran"): number {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
    return hour * 60 + minute;
  } catch {
    return now.getUTCHours() * 60 + now.getUTCMinutes();
  }
}

/**
 * Whether `now` falls inside the user's quiet-hours window (local time).
 * Handles windows that wrap past midnight (e.g. 22:00 → 08:00). An invalid or
 * zero-length window is treated as "not in quiet hours" (fail open, never
 * silently mute everything).
 */
export function isInQuietHours(
  pref: Pick<DeliveryPreference, "quietHoursEnabled" | "quietHoursStart" | "quietHoursEnd">,
  now: Date,
  timeZone = "Asia/Tehran",
): boolean {
  if (!pref.quietHoursEnabled) return false;
  const start = parseQuietTime(pref.quietHoursStart);
  const end = parseQuietTime(pref.quietHoursEnd);
  if (start === null || end === null || start === end) return false;
  const current = localMinutesOfDay(now, timeZone);
  if (start < end) return current >= start && current < end;
  // Wraps midnight: [start, 24:00) ∪ [00:00, end)
  return current >= start || current < end;
}

export type SuppressionReason = "category_disabled" | "quiet_hours" | "channel_disabled";

/**
 * Decide whether an external channel should be attempted for a notification.
 * Returns null when delivery is allowed, otherwise the reason it is skipped.
 */
export function externalChannelSuppression(
  kind: string,
  channel: "push" | "email" | "sms",
  pref: DeliveryPreference,
  now: Date,
  timeZone = "Asia/Tehran",
): SuppressionReason | null {
  if (!isKindAllowedByPreference(kind, pref)) return "category_disabled";
  if (isInQuietHours(pref, now, timeZone) && !isUrgentKind(kind)) return "quiet_hours";
  if (channel === "push" && !pref.pushEnabled) return "channel_disabled";
  if (channel === "email" && !pref.emailEnabled) return "channel_disabled";
  if (channel === "sms" && !pref.smsEnabled) return "channel_disabled";
  return null;
}
