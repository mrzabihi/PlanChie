"use client";

import { useState } from "react";
import {
  JALALI_MONTHS,
  faDigits,
  jalaliMonthLength,
  jalaliToIsoStrict,
  toJalali,
} from "@planchie/core/jalali";

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Gregorian ISO "YYYY-MM-DD" → Jalali {jy,jm,jd}, without any timezone drift. */
function isoToJalali(iso: string | null | undefined): { jy: number; jm: number; jd: number } | null {
  if (!iso) return null;
  const m = ISO_RE.exec(iso);
  if (!m) return null;
  return toJalali(Number(m[1]), Number(m[2]), Number(m[3]));
}

/**
 * Jalali → Gregorian ISO "YYYY-MM-DD" (single source of truth, see UserProfile).
 * PR03: strict — an invalid Esfand (30 in a non-leap year) returns null and is
 * never committed, instead of silently rolling over to the next month.
 */
function jalaliToIso(jy: number, jm: number, jd: number): string | null {
  return jalaliToIsoStrict(jy, jm, jd);
}

const MIN_YEAR = 1300; // ≈ 1921 میلادی
const MAX_YEAR = 1404;

/**
 * Shamsi (Jalali) birthdate field (PR03). Edits in the Persian calendar but
 * stores Gregorian ISO as the single source of truth. Day options are clamped
 * to the real month length, so an invalid Esfand day (e.g. 30 in a normal
 * year) can never be submitted. Conversion is integer-only — no timezone shift.
 */
export function JalaliDateField({
  name,
  value,
  disabled = false,
}: {
  name: string;
  value: string | null;
  disabled?: boolean;
}) {
  const [iso, setIso] = useState<string | null>(value || null);
  const j = isoToJalali(iso) ?? { jy: 1400, jm: 1, jd: 1 };
  const daysInMonth = jalaliMonthLength(j.jy, j.jm);
  const safeJd = Math.min(j.jd, daysInMonth);

  const years: number[] = [];
  for (let y = MAX_YEAR; y >= MIN_YEAR; y -= 1) years.push(y);

  function commit(nextJy: number, nextJm: number, nextJd: number) {
    const clamped = Math.min(nextJd, jalaliMonthLength(nextJy, nextJm));
    const next = jalaliToIso(nextJy, nextJm, clamped);
    // Strict conversion: an invalid date (e.g. 30 Esfand in a non-leap year)
    // is never committed — the previous valid value stays.
    if (next !== null) setIso(next);
  }

  return (
    <div className="jalali-date" dir="rtl">
      <input type="hidden" name={name} value={iso ?? ""} />

      <div className="jalali-date__row">
        <select
          aria-label="روز تولد (شمسی)"
          value={safeJd}
          disabled={disabled}
          onChange={(e) => commit(j.jy, j.jm, Number(e.target.value))}
        >
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {faDigits(d)}
            </option>
          ))}
        </select>

        <select
          aria-label="ماه تولد (شمسی)"
          value={j.jm}
          disabled={disabled}
          onChange={(e) => commit(j.jy, Number(e.target.value), j.jd)}
        >
          {JALALI_MONTHS.map((m, i) => (
            <option key={m} value={i + 1}>
              {m}
            </option>
          ))}
        </select>

        <select
          aria-label="سال تولد (شمسی)"
          value={j.jy}
          disabled={disabled}
          onChange={(e) => commit(Number(e.target.value), j.jm, j.jd)}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {faDigits(y)}
            </option>
          ))}
        </select>
      </div>

      {iso && (
        <button
          type="button"
          className="jalali-date__clear subtle"
          onClick={() => setIso(null)}
        >
          پاک کردن تاریخ تولد
        </button>
      )}
    </div>
  );
}
