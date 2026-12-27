/**
 * SR05 — destination-timezone helpers (pure, client-safe).
 *
 * Every helper takes an explicit IANA timezone and never reads the server's
 * or browser's local zone. Tehran is UTC+3:30 with no DST since 2022, but the
 * helpers use `Intl` so any destination zone works without a code change.
 *
 * Kept in its own module (exported as `@planchie/core/discovery/time`) so
 * client components can format destination-local times without pulling the
 * node-only core barrel into the browser bundle.
 */

export const TEHRAN_TZ = "Asia/Tehran";

/** SR05 — default destination timezone (Tehran pilot). */
export const DEFAULT_TZ = TEHRAN_TZ;

/** True when the string is a valid IANA timezone name. */
export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function partsInTz(ms: number, tz: string, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, ...options });
  return Object.fromEntries(
    fmt
      .formatToParts(new Date(ms))
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value]),
  );
}

/** Local calendar day key (YYYY-MM-DD) for an instant in a destination timezone. */
export function dayKeyInTz(ms: number, tz: string = DEFAULT_TZ): string {
  const parts = partsInTz(ms, tz, { year: "numeric", month: "2-digit", day: "2-digit" });
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Local hour (0-23) for an instant in a destination timezone. */
export function hourInTz(ms: number, tz: string = DEFAULT_TZ): number {
  const parts = partsInTz(ms, tz, { hour: "2-digit", hour12: false });
  const h = Number(parts.hour ?? "0");
  return h === 24 ? 0 : h;
}

/** D03 — weekday in a destination timezone (0 = Sunday … 6 = Saturday). */
export function weekdayInTz(ms: number, tz: string = DEFAULT_TZ): number {
  const parts = partsInTz(ms, tz, { weekday: "short" });
  const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return map[parts.weekday ?? "Sun"] ?? 0;
}

/**
 * D03 — the current or next Thursday+Friday window in the destination zone.
 * Iran's weekend is Thursday+Friday; if today is Thursday or Friday the
 * current weekend is used, otherwise the upcoming Thursday.
 */
export function weekendWindowInTz(
  now: number,
  tz: string = DEFAULT_TZ,
): { start: number; end: number } {
  const dayStart = dayStartInTz(now, tz);
  const wd = weekdayInTz(now, tz);
  let daysToThu: number;
  if (wd === 4) daysToThu = 0; // Thursday — current weekend starts today
  else if (wd === 5) daysToThu = -1; // Friday — current weekend started yesterday
  else daysToThu = (4 - wd + 7) % 7; // next Thursday
  const start = dayStart + daysToThu * 86_400_000;
  return { start, end: start + 2 * 86_400_000 };
}

/** SR05 — offset (ms) between local wall-clock time in tz and UTC at an instant. */
function tzOffsetMs(ms: number, tz: string): number {
  const parts = partsInTz(ms, tz, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const hour = Number(parts.hour === "24" ? "0" : (parts.hour ?? "0"));
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    hour,
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - ms;
}

/** SR05 — epoch ms of local midnight in a destination timezone. */
export function dayStartInTz(ms: number, tz: string = DEFAULT_TZ): number {
  const offset = tzOffsetMs(ms, tz);
  const localMs = ms + offset;
  const localDay = Math.floor(localMs / 86_400_000) * 86_400_000;
  return localDay - offset;
}

/** SR05 — time windows in a destination timezone, as absolute epoch-ms edges. */
export function windowEdgesInTz(
  now: number,
  tz: string = DEFAULT_TZ,
): { dayStart: number; dayEnd: number; weekEnd: number; soonEnd: number } {
  const dayStart = dayStartInTz(now, tz);
  return {
    dayStart,
    dayEnd: dayStart + 86_400_000,
    weekEnd: dayStart + 7 * 86_400_000,
    soonEnd: dayStart + 14 * 86_400_000,
  };
}

/**
 * SR05 — format an instant as a destination-local clock time (fa-IR).
 * Returns null for a missing instant. Never uses the browser's local zone.
 */
export function faTimeInTz(iso: string | null, tz: string = DEFAULT_TZ): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz,
  }).format(new Date(iso));
}

/** SR05 — Persian-digit hour label for the hour filter (e.g. «۱۸:۰۰»). */
export function faHourLabel(hour: number): string {
  const h = new Intl.NumberFormat("fa-IR", { minimumIntegerDigits: 2 }).format(hour);
  return `${h}:۰۰`;
}

export interface DayOption {
  /** YYYY-MM-DD in the destination timezone. */
  value: string;
  /** Persian label, e.g. «شنبه ۲۹ آذر». */
  label: string;
}

/**
 * SR05 — the next `count` calendar days in the destination timezone, starting
 * today. Used by the date filter so the options are the DESTINATION's days,
 * not the server's or browser's.
 */
export function nextDaysInTz(now: number, tz: string = DEFAULT_TZ, count = 14): DayOption[] {
  const start = dayStartInTz(now, tz);
  const out: DayOption[] = [];
  for (let i = 0; i < count; i += 1) {
    const ms = start + i * 86_400_000;
    const value = dayKeyInTz(ms, tz);
    const label = new Intl.DateTimeFormat("fa-IR", {
      timeZone: tz,
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date(ms));
    out.push({ value, label });
  }
  return out;
}
