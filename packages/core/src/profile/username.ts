/**
 * Public username (handle) — canonicalization + validation.
 *
 * The username is the account holder's single public identifier. It is stored
 * in canonical form only, so two visually-identical inputs can never both be
 * claimed. Rules (PlanChie-Profile-PWA-SIMO-V2 §username):
 *
 *   - 7–30 characters (after canonicalization)
 *   - must start with a Latin letter [a-z]
 *   - only Latin letters, ASCII digits, and underscore
 *   - no spaces, no invisible/zero-width/bidi characters
 *   - Persian/Arabic-Indic digits are converted to ASCII digits first
 *   - a leading `@` is stripped and never stored
 *   - NFKC-normalized, lower-cased
 *
 * The canonical form is what the unique index sees; the display form is
 * `@` + canonical.
 */

export const USERNAME_MIN = 7;
export const USERNAME_MAX = 30;

/** Persian (۰-۹) and Arabic-Indic (٠-٩) digits → ASCII. */
const DIGIT_MAP: Record<string, string> = {
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

/** Zero-width / bidi / format characters that must never appear in a handle. */
const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF\u00AD]/g;

const VALID_RE = /^[a-z][a-z0-9_]*$/;

/**
 * Canonicalize a raw username input. Returns the canonical string (which may
 * still be invalid — call `validateUsername` to check). Never throws.
 */
export function canonicalizeUsername(raw: string): string {
  if (typeof raw !== "string") return "";
  let s = raw.normalize("NFKC").trim();
  s = s.replace(/^@+/, ""); // strip leading @ (not stored)
  s = s.replace(INVISIBLE_RE, ""); // drop invisible/bidi chars
  s = s
    .split("")
    .map((ch) => DIGIT_MAP[ch] ?? ch)
    .join("");
  s = s.toLowerCase();
  return s;
}

export type UsernameError =
  | "empty"
  | "too_short"
  | "too_long"
  | "must_start_with_letter"
  | "invalid_chars";

export interface UsernameValidation {
  ok: boolean;
  /** Canonical form (always present, even when invalid, for display). */
  canonical: string;
  /** Display form `@canonical` (empty when canonical is empty). */
  display: string;
  error?: UsernameError;
  /** Persian message for the specific error (never generic). */
  message?: string;
}

const MESSAGES: Record<UsernameError, string> = {
  empty: "نام کاربری را وارد کن.",
  too_short: `نام کاربری باید حداقل ${USERNAME_MIN} نویسه باشد.`,
  too_long: `نام کاربری باید حداکثر ${USERNAME_MAX} نویسه باشد.`,
  must_start_with_letter: "نام کاربری باید با یک حرف انگلیسی شروع شود.",
  invalid_chars: "نام کاربری فقط می‌تواند شامل حروف انگلیسی، رقم و زیرخط (_) باشد.",
};

/** Validate a raw username input and return the canonical form + a specific error. */
export function validateUsername(raw: string): UsernameValidation {
  const canonical = canonicalizeUsername(raw);
  const display = canonical ? `@${canonical}` : "";

  if (canonical.length === 0) {
    return { ok: false, canonical, display, error: "empty", message: MESSAGES.empty };
  }
  if (canonical.length < USERNAME_MIN) {
    return { ok: false, canonical, display, error: "too_short", message: MESSAGES.too_short };
  }
  if (canonical.length > USERNAME_MAX) {
    return { ok: false, canonical, display, error: "too_long", message: MESSAGES.too_long };
  }
  if (!/^[a-z]/.test(canonical)) {
    return {
      ok: false,
      canonical,
      display,
      error: "must_start_with_letter",
      message: MESSAGES.must_start_with_letter,
    };
  }
  if (!VALID_RE.test(canonical)) {
    return { ok: false, canonical, display, error: "invalid_chars", message: MESSAGES.invalid_chars };
  }
  return { ok: true, canonical, display };
}

/** Convenience boolean check. */
export function isValidUsername(raw: string): boolean {
  return validateUsername(raw).ok;
}

/**
 * Suggest alternative usernames when the requested one is taken. Deterministic
 * and bounded (never an infinite loop): appends a short numeric suffix, then a
 * couple of readable variants. The caller still re-checks uniqueness.
 */
export function suggestUsernames(canonical: string, count = 3): string[] {
  const base = canonical.slice(0, USERNAME_MAX - 4) || "user";
  const out: string[] = [];
  for (let i = 1; out.length < count && i <= 99; i++) {
    const candidate = `${base}${i}`;
    if (candidate.length >= USERNAME_MIN && candidate.length <= USERNAME_MAX) out.push(candidate);
  }
  return out;
}
