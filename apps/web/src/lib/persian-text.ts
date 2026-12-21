/**
 * Persian search-text normalization + fuzzy matching (discover brief §6).
 *
 * SR02 — this module is now a thin adapter over the ONE search pipeline in
 * `@planchie/core/search` (normalize-search.ts + match.ts). The web app and
 * the server readmodel share the same normalization, tokenizer, synonym
 * table and typo tolerance, so a query behaves identically in the search
 * card and in `/api/search`.
 *
 * `normalizePersianText` keeps the web semantics (half-space → space) via
 * `normalizeForTokens`; the core's `normalizeForSearch` removes the ZWNJ
 * instead, which is what the trigram index uses.
 */
import {
  expandSynonyms,
  levenshtein,
  matchesSearch,
  normalizeForTokens,
  searchTokens,
  wordFuzzyMatch,
} from "@planchie/core/search";

export { expandSynonyms, levenshtein, matchesSearch, searchTokens, wordFuzzyMatch };

/**
 * Normalize a Persian string for *matching*:
 *   NFC → Arabic ي/ك → Persian → strip diacritics/tatweel → half-space treated
 *   as space → Persian/Arabic digits → ASCII → collapse whitespace.
 */
export function normalizePersianText(input: string): string {
  return normalizeForTokens(input);
}
