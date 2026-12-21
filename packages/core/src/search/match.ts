import { normalizeForSearch, normalizeForTokens, normalizeQuery } from "./normalize-search";

/**
 * Fuzzy search matching (CIMO phase 6, unified in SR02) — pure, deterministic,
 * store-free.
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

// ── SR02: unified Persian token pipeline ────────────────────────────────────

/** Split a query or field into normalized tokens (SR02 token view). */
export function searchTokens(input: string): string[] {
  return normalizeForTokens(input).split(" ").filter(Boolean);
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

/**
 * Ranked match strength for a query against one candidate text. Higher is
 * better; 0 means no match. Ordering is explicit so an exact match always
 * outranks a prefix, which outranks a phrase, which outranks a fuzzy typo:
 *   100 exact (normalized equality)
 *    80 prefix (candidate starts with the query)
 *    60 substring (query appears inside the candidate)
 *    40 every query token matches a candidate token (fuzzy/synonym)
 *    20 trigram similarity ≥ MIN_MATCH_SCORE
 */
export function searchScore(query: string, text: string): number {
  const q = normalizeQuery(query);
  if (q.length === 0) return 100;
  const t = normalizeQuery(text);
  if (t.length === 0) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.includes(q)) return 60;
  if (matchesSearch(query, text)) return 40;
  if (trigramSimilarity(t, q) >= MIN_MATCH_SCORE) return 20;
  return 0;
}

/**
 * Unified match strength for a query against a plan's searchable fields
 * (SR02). Returns 0 when the plan must NOT be shown, otherwise the best
 * `searchScore` across the fields with a floor of 40 (token match) or 20
 * (single-token trigram typo tolerance).
 *
 * The predicate is deliberately stricter than raw trigram similarity for
 * multi-token queries: every query token must match a field token (fuzzy or
 * synonym), so «کتاب خوانی» cannot pull in an unrelated plan that merely
 * shares a trigram with «خوانی». A single-token query keeps the trigram
 * fallback so «کتابخانی» still finds «کتابخوانی».
 */
export function scoreFields(fields: string[], query: string): number {
  const q = normalizeQuery(query);
  if (q.length === 0) return 100;
  const combined = fields.join(" ");
  if (matchesSearch(query, combined)) {
    let best = 40;
    for (const f of fields) {
      const s = searchScore(query, f);
      if (s > best) best = s;
    }
    return best;
  }
  if (!q.includes(" ") && bestMatchScore(fields, query) >= MIN_MATCH_SCORE) {
    let best = 20;
    for (const f of fields) {
      const s = searchScore(query, f);
      if (s > best) best = s;
    }
    return best;
  }
  return 0;
}

/**
 * Allowed correction for a near-typo query (SR02): word-aware «did you mean».
 *
 * Returns the query with each unknown token replaced by the closest token
 * from the candidate vocabulary (edit distance ≤ 1 for 4–5 char words, ≤ 2
 * for 6+ char words), or null when the query already matches a candidate
 * exactly or no token is close enough. Never invents a result — it only
 * rewrites the user's own words to a token that actually exists.
 */
export function suggestQuery(query: string, candidates: string[]): string | null {
  // Word vocabulary keeps ZWNJ compounds joined («کتاب‌خوانی» → «کتابخوانی»)
  // so a typo of a compound word can be corrected to the real compound.
  const joinedTokens = (s: string): string[] =>
    normalizeForSearch(s).split(" ").filter(Boolean);
  const qTokens = joinedTokens(query);
  if (qTokens.length === 0) return null;
  const qNorm = normalizeQuery(query);
  if (qNorm.length < 4) return null;

  // Already an exact hit → no correction needed.
  for (const c of candidates) {
    const nc = normalizeQuery(c);
    if (nc.length === 0) continue;
    if (nc === qNorm || nc.includes(qNorm)) return null;
  }

  // Candidate token vocabulary (normalized tokens, ZWNJ compounds joined).
  const vocab = new Set<string>();
  for (const c of candidates) {
    for (const tok of joinedTokens(c)) vocab.add(tok);
  }

  let changed = false;
  const out: string[] = [];
  for (const qt of qTokens) {
    if (qt.length < 4 || vocab.has(qt)) {
      out.push(qt);
      continue;
    }
    const maxDist = qt.length >= 6 ? 2 : 1;
    let best: { tok: string; dist: number } | null = null;
    for (const tok of vocab) {
      if (Math.abs(tok.length - qt.length) > maxDist) continue;
      const d = levenshtein(qt, tok);
      if (d <= maxDist && (best === null || d < best.dist)) best = { tok, dist: d };
    }
    if (best) {
      out.push(best.tok);
      changed = true;
    } else {
      out.push(qt);
    }
  }
  return changed ? out.join(" ") : null;
}
