/**
 * Search normalization (CIMO phase 6, unified in SR02) — canonicalize
 * Persian/Arabic text so fuzzy queries match regardless of half-space (ZWNJ),
 * Arabic-vs-Persian glyph variants, diacritics, digit script, or case. Pure
 * and deterministic; used both when writing a row's `*_normal` column and when
 * normalizing a query string, so index-entry and query-time share ONE path.
 */

/** Arabic glyph → Persian canonical form (also folded in normalize-handle.ts). */
const ARABIC_TO_PERSIAN: Record<string, string> = {
  "\u064A": "\u06CC", // ي → ی
  "\u0649": "\u06CC", // ى → ی
  "\u0643": "\u06A9", // ك → ک
  "\u0629": "\u0647", // ة → ه
  "\u06C0": "\u0647", // ۀ → ه
  "\u0622": "\u0627", // آ → ا
  "\u0623": "\u0627", // أ → ا
  "\u0625": "\u0627", // إ → ا
  "\u0624": "\u0648", // ؤ → و
  "\u0626": "\u06CC", // ئ → ی
  "\u0621": "", // ء → (drop)
};

function mapChars(s: string): string {
  let out = "";
  for (const ch of s) {
    const m = ARABIC_TO_PERSIAN[ch];
    out += m === undefined ? ch : m;
  }
  return out;
}

/** Remove Arabic diacritics (harakat), superscript alef, Quranic marks, tatweel. */
const DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/** Persian (۰-۹) and Arabic-Indic (٠-٩) digits → ASCII. */
const FA_DIGITS = /[\u06F0-\u06F9]/g;
const AR_DIGITS = /[\u0660-\u0669]/g;

function foldDigits(s: string): string {
  return s
    .replace(FA_DIGITS, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(AR_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Bounded memo for the pure normalizers. The discovery read model scores
 * every plan against the same query and re-normalizes the same field text
 * several times per plan (matchesSearch → searchScore → bestMatchScore), so
 * the same strings are normalized repeatedly. The functions are pure, so a
 * cache is safe; the cap keeps memory bounded on long-lived processes.
 */
const MEMO_CAP = 4096;
function memoize(fn: (raw: string) => string): (raw: string) => string {
  const cache = new Map<string, string>();
  return (raw: string): string => {
    const hit = cache.get(raw);
    if (hit !== undefined) return hit;
    const out = fn(raw);
    if (cache.size >= MEMO_CAP) cache.clear();
    cache.set(raw, out);
    return out;
  };
}

export const normalizeForSearch = memoize((raw: string): string => {
  return foldDigits(
    mapChars(raw.normalize("NFC").replace(DIACRITICS, "")),
  )
    .replace(/[\u200C\u200D]/g, "") // half-space / ZWJ
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
});

/**
 * Normalize a user query: same as above, plus strip a leading @ (username) or
 * # (hashtag) so «@رفقا» and «رفقا» match the same rows.
 */
export const normalizeQuery = memoize((raw: string): string => {
  return normalizeForSearch(raw).replace(/^[@#]+/, "").trim();
});

/**
 * Token-view normalization (SR02) — the web search card's semantics:
 * NFC → Arabic ي/ك → Persian → strip diacritics/tatweel → half-space treated
 * as a SPACE (so «کتاب‌خوانی» becomes two tokens) → Persian/Arabic digits →
 * ASCII → lowercase → collapse whitespace.
 *
 * Unlike `normalizeForSearch` this keeps آ/ة/ؤ intact (the web tests pin
 * «روزِ‌آفتابی» → «روز آفتابی»), and it is the single tokenizer shared by
 * the search card, the settings search, the sticker search and the server
 * readmodel.
 */
export const normalizeForTokens = memoize((raw: string): string => {
  return foldDigits(
    raw
      .normalize("NFC")
      .replace(/\u064A/g, "\u06CC") // ي → ی
      .replace(/\u0643/g, "\u06A9") // ك → ک
      .replace(DIACRITICS, "")
      .replace(/[\u200C\u200D]/g, " "),
  )
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
});
