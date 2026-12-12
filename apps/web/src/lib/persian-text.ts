/**
 * Persian search-text normalization + fuzzy matching (discover brief §6).
 *
 * Pure and dependency-free so the rules are unit-tested, not trusted to a
 * third party (non-negotiable #14). Used by the search card to match a query
 * against experience / plan / group / people names regardless of Arabic
 * glyphs, half-space vs space, and digit script.
 */

/** Arabic harakat, superscript alef, Quranic annotations, and tatweel. */
const ARABIC_DIACRITICS = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

/** Arabic Yeh (ي) and Kaf (ك) → Persian (ی / ک). */
const ARABIC_YEH = /\u064A/g;
const ARABIC_KAF = /\u0643/g;

/** Zero-width non-joiner (نیم‌فاصله). */
const ZWNJ = /\u200C/g;

const FA_DIGITS = /[۰-۹]/g;
const AR_DIGITS = /[٠-٩]/g;

const FA_DIGIT_MAP: Record<string, string> = {
  "۰": "0",
  "۱": "1",
  "۲": "2",
  "۳": "3",
  "۴": "4",
  "۵": "5",
  "۶": "6",
  "۷": "7",
  "۸": "8",
  "۹": "9",
};

const AR_DIGIT_MAP: Record<string, string> = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
};

/**
 * Normalize a Persian string for *matching*:
 *   NFC → Arabic ي/ك → Persian → strip diacritics/tatweel → half-space treated
 *   as space → Persian/Arabic digits → ASCII → collapse whitespace.
 */
export function normalizePersianText(input: string): string {
  return input
    .normalize("NFC")
    .replace(ARABIC_YEH, "ی")
    .replace(ARABIC_KAF, "ک")
    .replace(ARABIC_DIACRITICS, "")
    .replace(ZWNJ, " ")
    .replace(FA_DIGITS, (d) => FA_DIGIT_MAP[d] ?? d)
    .replace(AR_DIGITS, (d) => AR_DIGIT_MAP[d] ?? d)
    .replace(/\s+/g, " ")
    .trim();
}

/** Classic Levenshtein edit distance (full matrix, O(n·m)). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j]!;
  }
  return curr[b.length]!;
}

/**
 * Typo tolerance: words of 4+ characters match with Levenshtein ≤ 1; shorter
 * words must match exactly (brief §6).
 */
export function wordFuzzyMatch(queryWord: string, candidateWord: string): boolean {
  if (queryWord.length < 4) return queryWord === candidateWord;
  return levenshtein(queryWord, candidateWord) <= 1;
}

/**
 * Synonym dictionary for common product words (keys are *normalized*).
 * Seed only — extend with owner-validated mappings before launch.
 */
const SYNONYMS: Record<string, string[]> = {
  سینما: ["فیلم", "پردیس"],
};

// Reverse index so synonyms are symmetric: searching "فیلم" also finds "سینما".
const REVERSE_SYNONYMS: Record<string, string[]> = {};
for (const [word, syns] of Object.entries(SYNONYMS)) {
  for (const s of syns) {
    const existing = REVERSE_SYNONYMS[s];
    if (existing) existing.push(word);
    else REVERSE_SYNONYMS[s] = [word];
  }
}

/** Return the word plus any synonyms (both directions), all normalized. */
export function expandSynonyms(normalizedWord: string): string[] {
  return [
    normalizedWord,
    ...(SYNONYMS[normalizedWord] ?? []),
    ...(REVERSE_SYNONYMS[normalizedWord] ?? []),
  ];
}

/** Split a query into normalized tokens. */
export function searchTokens(query: string): string[] {
  return normalizePersianText(query).split(" ").filter(Boolean);
}

/**
 * True when every query token fuzzy-matches some token of `text` (allowing
 * synonyms). An empty query matches everything.
 */
export function matchesSearch(query: string, text: string): boolean {
  const qTokens = searchTokens(query);
  if (qTokens.length === 0) return true;
  const fieldTokens = searchTokens(text);
  return qTokens.every((qt) =>
    expandSynonyms(qt).some((syn) => fieldTokens.some((ft) => wordFuzzyMatch(syn, ft))),
  );
}
