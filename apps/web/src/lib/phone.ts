/**
 * Phone number normalization for the auth flow.
 *
 * Scope: the pilot is Tehran/Iran, so Iran gets first-class handling. Other
 * countries fall back to a light E.164-ish normalization. We deliberately do
 * NOT pull in a full libphonenumber dependency for this slice — the rules we
 * need are small, testable, and dependency-free. (Justified in DECISIONS.md.)
 *
 * Iran accepts all common local shapes and normalizes to E.164 (+98…):
 *   09121234567 · 9121234567 · +989121234567 · 00989121234567
 *   with spaces, dashes, parentheses, and Persian/Arabic-Indic digits.
 */

export interface Country {
  /** ISO 3166-1 alpha-2 */
  code: string;
  /** Persian display name */
  nameFa: string;
  /** E.164 dialing code without the plus, e.g. "98" */
  dial: string;
  /** National significant number length(s) for basic validation */
  nsnLengths: number[];
  /** Flag emoji (decorative; the name is always shown as text) */
  flag: string;
}

export const COUNTRIES: Country[] = [
  { code: "IR", nameFa: "ایران", dial: "98", nsnLengths: [10], flag: "🇮🇷" },
  { code: "TR", nameFa: "ترکیه", dial: "90", nsnLengths: [10], flag: "🇹🇷" },
  { code: "AE", nameFa: "امارات", dial: "971", nsnLengths: [9], flag: "🇦🇪" },
  { code: "DE", nameFa: "آلمان", dial: "49", nsnLengths: [10, 11], flag: "🇩🇪" },
  { code: "GB", nameFa: "بریتانیا", dial: "44", nsnLengths: [10], flag: "🇬🇧" },
  { code: "US", nameFa: "آمریکا", dial: "1", nsnLengths: [10], flag: "🇺🇸" },
  { code: "CA", nameFa: "کانادا", dial: "1", nsnLengths: [10], flag: "🇨🇦" },
  { code: "FR", nameFa: "فرانسه", dial: "33", nsnLengths: [9], flag: "🇫🇷" },
  { code: "NL", nameFa: "هلند", dial: "31", nsnLengths: [9], flag: "🇳🇱" },
  { code: "SE", nameFa: "سوئد", dial: "46", nsnLengths: [7, 8, 9], flag: "🇸🇪" },
  { code: "AU", nameFa: "استرالیا", dial: "61", nsnLengths: [9], flag: "🇦🇺" },
  { code: "JP", nameFa: "ژاپن", dial: "81", nsnLengths: [10], flag: "🇯🇵" },
];

export const DEFAULT_COUNTRY = COUNTRIES[0]!; // Iran

/** Map Persian (۰-۹) and Arabic-Indic (٠-٩) digits to ASCII. */
export function toAsciiDigits(input: string): string {
  return input
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/** Strip everything that is not a digit or a leading plus. */
export function stripFormatting(input: string): string {
  const ascii = toAsciiDigits(input).trim();
  const hasPlus = ascii.startsWith("+");
  const digits = ascii.replace(/[^\d]/g, "");
  return hasPlus ? `+${digits}` : digits;
}

export interface NormalizeResult {
  ok: boolean;
  /** E.164 value, e.g. "+989121234567" */
  e164?: string;
  /** National significant number (digits after the country code) */
  nsn?: string;
  /** Persian error message when not ok */
  error?: string;
}

/**
 * Normalize a raw phone input for a given country into E.164.
 * Handles the country code being present or absent, and never doubles it.
 */
export function normalizePhone(raw: string, country: Country): NormalizeResult {
  const cleaned = stripFormatting(raw);
  if (!cleaned) return { ok: false, error: "شمارهٔ موبایل را وارد کن." };

  let digits = cleaned.replace(/^\+/, "");

  // Remove international prefix 00
  if (digits.startsWith("00")) digits = digits.slice(2);

  // Remove the country dial code if the user typed it (avoid doubling).
  if (digits.startsWith(country.dial)) {
    const rest = digits.slice(country.dial.length);
    // Only treat as country code if the remainder looks like a valid NSN.
    if (country.nsnLengths.includes(rest.length)) {
      digits = rest;
    }
  }

  // Iran-specific: drop a single leading 0 (e.g. 0912… → 912…).
  if (country.code === "IR" && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  if (!country.nsnLengths.includes(digits.length)) {
    return {
      ok: false,
      error:
        country.code === "IR"
          ? "شمارهٔ موبایل ایران باید ۱۰ رقم باشد (مثل ۰۹۱۲۱۲۳۴۵۶۷)."
          : "طول شماره برای این کشور درست نیست.",
    };
  }

  // Iran mobile numbers start with 9 after the leading 0 is dropped.
  if (country.code === "IR" && !digits.startsWith("9")) {
    return { ok: false, error: "شمارهٔ موبایل ایران باید با ۰۹ شروع شود." };
  }

  return { ok: true, e164: `+${country.dial}${digits}`, nsn: digits };
}

/** Mask an E.164 number for display, e.g. +989121234567 → +989 ••• 4567 */
export function maskPhone(e164: string): string {
  const digits = e164.replace(/[^\d]/g, "");
  if (digits.length < 7) return e164;
  const head = digits.slice(0, 3);
  const tail = digits.slice(-4);
  return `+${head} ••• ${tail}`;
}
