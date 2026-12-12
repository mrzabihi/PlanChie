/**
 * Handle canonicalization (CIMO phase 1) — unique-name normalization so
 * «رفقا» and «رفقا» (Arabic kaf) never collide, and so handles are safe slugs.
 *
 * Rules:
 *   - strip leading @; trim; lowercase latin; collapse whitespace to "-"
 *   - normalize Arabic Yeh/Kaf/Teh-Marbuta/Alef to Persian ی / ک / ه / ا
 *   - remove ZWNJ (U+200C) so the same word with/without half-space collides
 *   - keep only [a-z0-9] + Persian block + "-" "_"
 *   - min 3, max 30 chars; otherwise null (invalid)
 */

const ARABIC_TO_PERSIAN: Record<string, string> = {
  "ي": "ی",
  "ى": "ی",
  "ك": "ک",
  "ة": "ه",
  "أ": "ا",
  "إ": "ا",
  "آ": "ا",
  "ؤ": "و",
  "ئ": "ی",
};

function canonicalizePersian(s: string): string {
  return s
    .split("")
    .map((ch) => ARABIC_TO_PERSIAN[ch] ?? ch)
    .join("");
}

const INVALID_CHARS = /[^\u0600-\u06FFa-z0-9_-]/g;

export function normalizeHandle(raw: string): string | null {
  if (typeof raw !== "string") return null;
  let s = raw.trim().replace(/^@+/, "");
  if (s === "") return null;
  s = canonicalizePersian(s);
  s = s
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(INVALID_CHARS, "")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
  if (s.length < 3 || s.length > 30) return null;
  return s;
}
