/**
 * PS08 — «حتی در خرابی جلوه گرافیکی به سوابق دسترسی داشته باشم».
 *
 * Pure helpers for the passport records list view: flatten the booklet into a
 * stable, keyboard-friendly record list, and decide whether the booklet or the
 * list view should be shown (reduced motion → list by default; an explicit
 * choice always wins).
 */
import type { PassportBookData } from "./book-types";

export interface PassportRecord {
  stampId: string;
  date: string;
  serial: string;
  city: string | null;
  planId: string | null;
  issuedAt: string;
  pageNo: number;
}

/** Flatten the booklet pages into one stable list (newest first, serial tiebreak). */
export function buildPassportRecords(data: PassportBookData): PassportRecord[] {
  const out: PassportRecord[] = [];
  for (const page of data.pages) {
    for (const s of page.stamps) {
      out.push({
        stampId: s.stampId,
        date: s.date,
        serial: s.serial,
        city: s.city,
        planId: s.planId,
        issuedAt: s.issuedAt,
        pageNo: page.pageNo,
      });
    }
  }
  out.sort((a, b) => {
    const dt = Date.parse(b.issuedAt) - Date.parse(a.issuedAt);
    if (dt !== 0) return dt;
    return a.serial < b.serial ? -1 : a.serial > b.serial ? 1 : 0;
  });
  return out;
}

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Convert Persian/Arabic-Indic digits to ASCII so `\d` matches them. */
export function toAsciiDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (ch) => {
    const p = PERSIAN_DIGITS.indexOf(ch);
    if (p >= 0) return String(p);
    const a = ARABIC_DIGITS.indexOf(ch);
    return a >= 0 ? String(a) : ch;
  });
}

/**
 * Extract the 4-digit year from a formatted stamp date. `formatJalali` emits
 * Persian digits («۱۵ آذر ۱۴۰۵»), and JS `\d` does not match them — normalize
 * first so the year filter actually works.
 */
export function recordYear(date: string): string | null {
  return toAsciiDigits(date).match(/\d{4}/)?.[0] ?? null;
}

export type PassportViewMode = "booklet" | "list";

/**
 * Decide which view to show. Reduced motion defaults to the list view; an
 * explicit user choice always wins.
 */
export function resolvePassportView(input: {
  motion: "full" | "reduce";
  preference: PassportViewMode | null;
}): PassportViewMode {
  if (input.preference) return input.preference;
  return input.motion === "reduce" ? "list" : "booklet";
}
