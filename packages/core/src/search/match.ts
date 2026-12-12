import { normalizeQuery } from "./normalize-search";

/**
 * Fuzzy search matching (CIMO phase 6) — pure, deterministic, store-free.
 *
 * The PostgreSQL read path ranks with pg_trgm GIN similarity; this module is
 * the in-memory (dev-store) equivalent so the «کتابخوانی / کتاب‌خوانی /
 * كتاب خواني / کتابخانی» family all match regardless of backend. Exact and
 * prefix/substring matches score 1.0; otherwise a trigram overlap coefficient
 * is used so near-typos still surface with an honest lower score.
 */

/** Character trigrams with boundary padding (pg_trgm-style). */
export function trigrams(s: string): Set<string> {
  const padded = `  ${s}  `;
  const set = new Set<string>();
  for (let i = 0; i + 3 <= padded.length; i += 1) {
    set.add(padded.slice(i, i + 3));
  }
  return set;
}

/**
 * Similarity in [0,1]. Exact substring (which covers prefix matches) wins at
 * 1.0; otherwise the trigram overlap coefficient.
 */
export function trigramSimilarity(a: string, b: string): number {
  const na = normalizeQuery(a);
  const nb = normalizeQuery(b);
  if (na.length === 0 || nb.length === 0) return 0;
  if (na.includes(nb) || nb.includes(na)) return 1;
  const A = trigrams(na);
  const B = trigrams(nb);
  if (A.size === 0 || B.size === 0) return 0;
  let overlap = 0;
  for (const g of A) if (B.has(g)) overlap += 1;
  return overlap / Math.min(A.size, B.size);
}

/** Minimum similarity a fuzzy hit must reach to be surfaced. */
export const MIN_MATCH_SCORE = 0.4;

/**
 * Best similarity of `query` against any of `fields`. An empty query matches
 * everything (score 1) so callers can treat "no query" as "no filter".
 */
export function bestMatchScore(fields: string[], query: string): number {
  const q = normalizeQuery(query);
  if (q.length === 0) return 1;
  let best = 0;
  for (const f of fields) {
    const s = trigramSimilarity(f, q);
    if (s > best) best = s;
  }
  return best;
}

/** Whether a query should be considered a fuzzy match against the fields. */
export function matchesQuery(fields: string[], query: string): boolean {
  return bestMatchScore(fields, query) >= MIN_MATCH_SCORE;
}
