/**
 * Search normalization (CIMO phase 6) — canonicalize Persian/Arabic text so
 * fuzzy queries match regardless of half-space (ZWNJ), Arabic-vs-Persian glyph
 * variants, diacritics, or case. Pure and deterministic; used both when writing
 * a row's `*_normal` column and when normalizing a query string.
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

/** Remove Arabic diacritics (harakat), superscript alef, and tatweel. */
const DIACRITICS = /[\u064B-\u065F\u0670\u0640]/g;

export function normalizeForSearch(raw: string): string {
  return mapChars(raw.replace(DIACRITICS, ""))
    .replace(/[\u200C\u200D]/g, "") // half-space / ZWJ
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalize a user query: same as above, plus strip a leading @ (username) or
 * # (hashtag) so «@رفقا» and «رفقا» match the same rows.
 */
export function normalizeQuery(raw: string): string {
  return normalizeForSearch(raw).replace(/^[@#]+/, "").trim();
}
