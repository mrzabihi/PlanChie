/**
 * Pure helpers for the wizard's «چه زمانی» step.
 *
 * The wizard's canonical time value is a `YYYY-MM-DDTHH:mm` string in Tehran
 * wall time (the same shape a `datetime-local` input produces, and the shape
 * the draft API stores). These helpers convert between that string and the
 * Jalali date + time the picker shows, so the conversion logic is unit-testable
 * without rendering the client component.
 *
 * Kept free of React and of any `@planchie/core` barrel import (the barrel
 * pulls `node:crypto`); only the pure `@planchie/core/jalali` subpath is used.
 */
import {
  faDigits,
  formatJalali,
  jalaliWeekday,
  PERSIAN_WEEKDAYS,
  toGregorian,
  toJalali,
} from "@planchie/core/jalali";

export interface JalaliDate {
  jy: number;
  jm: number;
  jd: number;
}

export interface ParsedStartsAt extends JalaliDate {
  hh: number;
  mm: number;
}

const pad2 = (n: number): string => String(n).padStart(2, "0");

/** Tehran civil "today" as a Jalali date (client-safe; no server needed). */
export function tehranTodayJalali(now: Date = new Date()): JalaliDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const pick = (type: string, fallback: number): number => {
    const n = Number(parts.find((p) => p.type === type)?.value);
    return Number.isFinite(n) ? n : fallback;
  };
  // Fall back to the UTC civil date only if Intl ever returns no parts.
  return toJalali(
    pick("year", now.getUTCFullYear()),
    pick("month", now.getUTCMonth() + 1),
    pick("day", now.getUTCDate()),
  );
}

/**
 * Parse the wizard's canonical `YYYY-MM-DDTHH:mm` (Tehran wall time) into a
 * Jalali date + time. Returns null for empty/malformed values.
 */
export function parseStartsAt(value: string): ParsedStartsAt | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const gy = Number(m[1]);
  const gm = Number(m[2]);
  const gd = Number(m[3]);
  const hh = Number(m[4]);
  const mm = Number(m[5]);
  if (![gy, gm, gd, hh, mm].every((n) => Number.isFinite(n))) return null;
  if (hh > 23 || mm > 59) return null;
  const j = toJalali(gy, gm, gd);
  return { ...j, hh, mm };
}

/** Compose the canonical `YYYY-MM-DDTHH:mm` string from Jalali + time. */
export function composeStartsAt(
  jy: number,
  jm: number,
  jd: number,
  hh: number,
  mm: number,
): string {
  const g = toGregorian(jy, jm, jd);
  return `${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}T${pad2(hh)}:${pad2(mm)}`;
}

/**
 * Human Jalali summary of a canonical `startsAt` value, e.g.
 * «شنبه ۲۹ آذر ۱۴۰۵، ساعت ۱۸:۳۰». Null when the value is empty or malformed.
 */
export function formatStartsSummary(value: string): string | null {
  const p = parseStartsAt(value);
  if (!p) return null;
  const weekday = PERSIAN_WEEKDAYS[jalaliWeekday(p.jy, p.jm, p.jd)] ?? "";
  return `${weekday} ${formatJalali(p.jy, p.jm, p.jd)}، ساعت ${faDigits(pad2(p.hh))}:${faDigits(
    pad2(p.mm),
  )}`;
}
