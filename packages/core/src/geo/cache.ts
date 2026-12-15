/**
 * In-process TTL cache for location-intelligence responses.
 *
 * Pure (no env, no fetch). The web layer owns the singleton on `globalThis`
 * (dev-no-DB convention); production maps to Redis or a DB table later.
 * Cache keys are endpoint specs — never an API key.
 */

export interface CacheEntry {
  at: number;
  value: unknown;
}

export interface GeoCacheStats {
  size: number;
  entries: Array<{ key: string; ageMs: number }>;
}

export interface GeoCache {
  get<T>(key: string, ttlMs: number, now?: number): T | undefined;
  set(key: string, value: unknown, ttlMs: number, now?: number): void;
  clear(): number;
  stats(now?: number): GeoCacheStats;
}

export function createGeoCache(): GeoCache {
  const store = new Map<string, CacheEntry>();

  function prune(now: number, ttlMs: number): void {
    for (const [k, v] of store) {
      if (now - v.at > ttlMs * 4) store.delete(k);
    }
  }

  return {
    get<T>(key: string, ttlMs: number, now: number = Date.now()): T | undefined {
      const hit = store.get(key);
      if (!hit) return undefined;
      if (now - hit.at >= ttlMs) return undefined;
      return hit.value as T;
    },
    set(key: string, value: unknown, ttlMs: number, now: number = Date.now()): void {
      prune(now, ttlMs);
      store.set(key, { at: now, value });
    },
    clear(): number {
      const n = store.size;
      store.clear();
      return n;
    },
    stats(now: number = Date.now()): GeoCacheStats {
      const entries: Array<{ key: string; ageMs: number }> = [];
      for (const [k, v] of store) entries.push({ key: k, ageMs: now - v.at });
      return { size: store.size, entries };
    },
  };
}

const globalCache = globalThis as unknown as { __planchieGeoCache?: GeoCache };

/** Process-wide cache singleton (dev-no-DB). */
export function getGeoCache(): GeoCache {
  if (!globalCache.__planchieGeoCache) {
    globalCache.__planchieGeoCache = createGeoCache();
  }
  return globalCache.__planchieGeoCache;
}

/** Test helper: drop the singleton so each test starts clean. */
export function resetGeoCache(): void {
  delete globalCache.__planchieGeoCache;
}
