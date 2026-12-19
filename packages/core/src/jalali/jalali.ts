/**
 * Jalali (Persian Solar Hijri) calendar — pure, dependency-free.
 *
 * This is the standard jalaali algorithm (Behrooz Kamary, MIT) transcribed to
 * TypeScript, so the product has NO heavy calendar dependency (non-negotiable
 * #14) and the conversion rules are unit-tested, not trusted to a third party.
 *
 * Gregorian↔Jalali conversion is exact and lossless for the whole supported
 * range; weekday and month-length helpers derive from it. The Iranian week
 * starts on Saturday (شنبه).
 */

export interface JalaliDate {
  jy: number;
  jm: number; // 1..12
  jd: number; // 1..31
}

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
];

function div(a: number, b: number): number {
  return Math.trunc(a / b);
}
function mod(a: number, b: number): number {
  return a - Math.trunc(a / b) * b;
}

interface JalCalResult {
  leap: number; // 0..4 (leap of the following year)
  gy: number;
  march: number; // day of Farvardin 1 in the Gregorian March
}

function jalCal(jy: number): JalCalResult {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0]!;
  let jump = 0;

  for (let i = 1; i < bl; i += 1) {
    const jm = BREAKS[i]!;
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return { leap, gy, march };
}

/** Gregorian date → Julian day number. */
function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

/** Julian day number → Gregorian date. */
function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

/** Jalali date → Julian day number. */
function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

/** Julian day number → Jalali date. */
function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

/**
 * PR03 — an instant (epoch ms) → Jalali date in Tehran civil time.
 *
 * Using the host's local timezone would shift the day when the server runs in
 * UTC (or any other zone). The product's civil calendar is Asia/Tehran, so
 * every instant-to-date conversion goes through this helper.
 */
export function toJalaliTehran(ms: number): JalaliDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(ms));
  const pick = (type: string, fallback: number): number => {
    const n = Number(parts.find((p) => p.type === type)?.value);
    return Number.isFinite(n) ? n : fallback;
  };
  const d = new Date(ms);
  return toJalali(
    pick("year", d.getUTCFullYear()),
    pick("month", d.getUTCMonth() + 1),
    pick("day", d.getUTCDate()),
  );
}

export function toGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  return d2g(j2d(jy, jm, jd));
}

export function isLeapJalali(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapJalali(jy) ? 30 : 29;
}

/**
 * PR03 — strict Jalali date validation. Rejects a non-existent Esfand day
 * (30 Esfand in a non-leap year), out-of-range months/days, and non-integers.
 * The UI clamps day options, but this is the server-side / pure guard so an
 * invalid Esfand can never be committed even if a client bypasses the picker.
 */
export function isValidJalaliDate(jy: number, jm: number, jd: number): boolean {
  if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) return false;
  if (jy < 1 || jy > 9999) return false;
  if (jm < 1 || jm > 12) return false;
  if (jd < 1) return false;
  return jd <= jalaliMonthLength(jy, jm);
}

/**
 * PR03 — Jalali → Gregorian ISO "YYYY-MM-DD" that returns null for an invalid
 * Jalali date instead of silently rolling over (e.g. 30 Esfand 1402 → null).
 * Integer-only: no Date object, so no timezone can shift the day.
 */
export function jalaliToIsoStrict(jy: number, jm: number, jd: number): string | null {
  if (!isValidJalaliDate(jy, jm, jd)) return null;
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${gy}-${p(gm)}-${p(gd)}`;
}

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
] as const;

export function jalaliMonthName(jm: number): string {
  return JALALI_MONTHS[jm - 1] ?? "";
}

export const PERSIAN_WEEKDAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
] as const;

/** 0 = شنبه … 6 = جمعه (Iranian week starts Saturday). */
export function jalaliWeekday(jy: number, jm: number, jd: number): number {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  const js = Date.UTC(gy, gm - 1, gd);
  const sundayBased = new Date(js).getUTCDay(); // 0=Sun … 6=Sat
  return (sundayBased + 1) % 7; // shift to Sat=0
}

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function faDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)] ?? d);
}

/** "۱۵ آذر ۱۴۰۵" (Persian digits). */
export function formatJalali(jy: number, jm: number, jd: number): string {
  return `${faDigits(jd)} ${jalaliMonthName(jm)} ${faDigits(jy)}`;
}
