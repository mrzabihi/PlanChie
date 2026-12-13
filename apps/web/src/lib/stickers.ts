/**
 * Sticker index client layer (J1–J4).
 *
 * The 1090-sticker index (`/brand/stickers/v1/index.json`, NO 5 ids 1–448 +
 * NO 6 ids 449–816 + Tehran ids 839–1090) is *metadata only* — ids,
 * Persian/English labels, and public file paths. It is fetched once and
 * cached; the binary WebP/icon files are loaded lazily by the browser only for
 * the stickers actually rendered (never all 1090 at once).
 *
 * Pure functions (search/suggest) are kept side-effect-free so they are unit
 * tested directly; the `loadStickerIndex` fetch wrapper is a thin cache.
 */
import {
  SEARCH_ALIASES,
  SURFACE_DEFAULTS,
  TOPIC_STICKERS,
  WORLD_STICKERS,
  isSensitive,
  type ArtSurface,
} from "@planchie/core/artwork";
import { levenshtein, normalizePersianText } from "./persian-text";

export interface StickerMeta {
  id: number;
  fa: string;
  en: string;
  /** Public path relative to `/brand/stickers/v1/` (e.g. `webp/039-….webp`). */
  path: string | null;
  icon: string | null;
  svg: string | null;
  hash: string;
}

export interface StickerIndexData {
  version: string;
  hash: string;
  count: number;
  items: StickerMeta[];
}

/** Read-only lookup used by the `Sticker` component. */
export interface StickerLookup {
  get(id: number): StickerMeta | null;
}

export const STICKER_INDEX_URL = "/brand/stickers/v1/index.json";

/** Build an id → meta lookup from a loaded index. */
export function toLookup(data: StickerIndexData): StickerLookup {
  const map = new Map<number, StickerMeta>();
  for (const item of data.items) map.set(item.id, item);
  return { get: (id) => map.get(id) ?? null };
}

let cachedIndex: Promise<StickerIndexData> | null = null;

/** Fetch + cache the sticker index (client only; pass `fetchFn` in tests). */
export function loadStickerIndex(
  fetchFn: typeof fetch = fetch,
): Promise<StickerIndexData> {
  if (!cachedIndex) {
    cachedIndex = fetchFn(STICKER_INDEX_URL, { cache: "force-cache" }).then(async (res) => {
      if (!res.ok) throw new Error(`sticker index ${res.status}`);
      const data = (await res.json()) as StickerIndexData;
      if (!Array.isArray(data.items)) throw new Error("sticker index malformed");
      return data;
    });
    cachedIndex.catch(() => {
      cachedIndex = null; // allow a retry on next call
    });
  }
  return cachedIndex;
}

/** Reset the in-memory cache (used by tests). */
export function resetStickerIndexCache(): void {
  cachedIndex = null;
}

function tokens(input: string): string[] {
  return normalizePersianText(input).split(" ").filter(Boolean);
}

/**
 * Deterministic suggestions for a surface, most relevant first, sensitive-free.
 * Order: topic keyword matches (most specific first) → world → surface default
 * → a small set of safe neutral stickers. Never random, never sensitive.
 */
export function suggestStickerIds(
  opts: { surface: ArtSurface; world?: string | null; topic?: string | null },
  limit = 8,
): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  const push = (id: number | null | undefined) => {
    if (id == null || seen.has(id) || isSensitive(id)) return;
    seen.add(id);
    out.push(id);
  };

  const t = tokens(opts.topic ?? "");
  const keys = Object.keys(TOPIC_STICKERS).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    const k = tokens(key);
    if (k.length > 0 && k.every((w) => t.includes(w))) push(TOPIC_STICKERS[key]);
  }
  if (opts.world) push(WORLD_STICKERS[opts.world]);
  push(SURFACE_DEFAULTS[opts.surface]);

  // Safe, always-useful neutrals to round out a sparse list (all non-sensitive).
  for (const id of SAFE_NEUTRALS) push(id);

  return out.slice(0, limit);
}

/** Safe neutral fallbacks — curation, not auto (no fabricated context). */
const SAFE_NEUTRALS = [2, 16, 420, 440, 354, 430, 446] as const;

interface Scored {
  item: StickerMeta;
  score: number;
}

/**
 * Non-negative match strength (0 = no match). Deliberately never penalizes a
 * miss, so an *optional* field (e.g. a missing alias, or an absent English
 * label) can't cancel a real match elsewhere in fa/en.
 */
function matchScore(field: string, qTokens: string[]): number {
  const fTokens = tokens(field);
  let score = 0;
  for (const qt of qTokens) {
    if (fTokens.includes(qt)) score += 3;
    else if (fTokens.some((ft) => ft.startsWith(qt))) score += 1;
  }
  return score;
}

/**
 * Normalized Persian search over fa + en + curated aliases. Explicit search may
 * return sensitive stickers (they are "on demand", never auto-suggested).
 * Empty query → empty result (caller shows suggestions instead).
 */
export function searchStickers(items: StickerMeta[], query: string, limit = 24): StickerMeta[] {
  const q = normalizePersianText(query);
  if (!q) return [];
  const qTokens = q.split(" ").filter(Boolean);

  const scored: Scored[] = [];
  for (const item of items) {
    const alias = SEARCH_ALIASES[item.id]?.join(" ") ?? "";
    let score = matchScore(item.fa, qTokens) * 2 + matchScore(item.en, qTokens);
    if (alias) score += matchScore(alias, qTokens) * 2;

    // Fuzzy correction for short single-token queries (typo tolerance).
    if (qTokens.length === 1 && q.length >= 3) {
      const candidates = [item.fa, item.en, ...(SEARCH_ALIASES[item.id] ?? [])];
      for (const c of candidates) {
        const dist = levenshtein(q, normalizePersianText(c));
        if (dist <= 2 && c.length > 0) score += Math.max(0, 2 - dist);
      }
    }

    if (score > 0) scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score || a.item.id - b.item.id);
  return scored.slice(0, limit).map((s) => s.item);
}
