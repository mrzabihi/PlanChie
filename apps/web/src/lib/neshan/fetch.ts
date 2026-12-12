import {
  buildNeshanRequest,
  buildQueryString,
  neshanError,
  neshanGate,
  neshanStatusToCode,
  readNeshanConfig,
  type NeshanEndpointSpec,
  type NeshanErrorCode,
  type NeshanService,
} from "@planchie/core/geo";

/**
 * The server-side Neshan HTTP client (web layer). The service key is injected
 * here from env only — it never crosses into a client bundle. Errors are
 * mapped to stable codes + honest Persian messages and rethrown as
 * `NeshanFetchError` so route handlers can answer with the right HTTP status.
 */

export class NeshanFetchError extends Error {
  readonly code: NeshanErrorCode;
  readonly status: number;
  constructor(code: NeshanErrorCode, status: number, message: string) {
    super(message);
    this.name = "NeshanFetchError";
    this.code = code;
    this.status = status;
  }
}

/** Internal error code → HTTP status to send back to the client. */
export function neshanHttpStatus(code: NeshanErrorCode): number {
  switch (code) {
    case "INVALID_ARGUMENT":
    case "COORD_PARSE":
      return 400;
    case "NO_ROUTE":
      return 422;
    case "LIMIT_EXCEEDED":
    case "RATE_LIMITED":
      return 429;
    case "NOT_CONFIGURED":
    case "SERVICE_DISABLED":
      return 503;
    case "TIMEOUT":
      return 504;
    case "KEY_INVALID":
    case "SERVICE_FORBIDDEN":
    case "UPSTREAM_ERROR":
    case "UNKNOWN":
      return 502;
  }
}

export async function neshanFetch<T>(
  service: NeshanService,
  spec: NeshanEndpointSpec,
  timeoutMs?: number,
): Promise<T> {
  const config = readNeshanConfig();
  const gate = neshanGate(config, service);
  if (gate) {
    throw new NeshanFetchError(gate.code, neshanHttpStatus(gate.code), gate.message_fa);
  }

  const { url, headers } = buildNeshanRequest(
    config.baseUrl,
    spec,
    config.serviceKey as string,
  );

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(timeoutMs ?? config.timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    const timedOut =
      err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    const code: NeshanErrorCode = timedOut ? "TIMEOUT" : "UPSTREAM_ERROR";
    throw new NeshanFetchError(code, neshanHttpStatus(code), neshanError(code).message_fa);
  }

  if (!res.ok) {
    const code = neshanStatusToCode(res.status);
    throw new NeshanFetchError(code, neshanHttpStatus(code), neshanError(code).message_fa);
  }

  return (await res.json()) as T;
}

interface CacheEntry {
  at: number;
  value: unknown;
}

const globalCache = globalThis as unknown as {
  __planchieNeshanCache?: Map<string, CacheEntry>;
};

function cache(): Map<string, CacheEntry> {
  if (!globalCache.__planchieNeshanCache) {
    globalCache.__planchieNeshanCache = new Map();
  }
  return globalCache.__planchieNeshanCache;
}

/**
 * In-memory cache introspection for the admin «نقشه و مکان» panel. Honest:
 * this is a per-process cache (globalThis), NOT persisted — it resets on
 * server restart and exists only to soften the live upstream.
 */
export function neshanCacheStats(): { size: number; entries: Array<{ key: string; ageMs: number }> } {
  const now = Date.now();
  const entries: Array<{ key: string; ageMs: number }> = [];
  for (const [k, v] of cache()) {
    entries.push({ key: k, ageMs: now - v.at });
  }
  return { size: cache().size, entries };
}

export function neshanCacheClear(): number {
  const n = cache().size;
  cache().clear();
  return n;
}

/**
 * Cached variant with a caller-supplied TTL. Cache key is the endpoint spec,
 * never the key. Live-traffic responses must NOT use this (routing uses
 * `neshanFetch` directly); search/geocode/reverse/region do.
 */
export async function cachedNeshanFetch<T>(
  service: NeshanService,
  spec: NeshanEndpointSpec,
  ttlMs: number,
  timeoutMs?: number,
): Promise<T> {
  const key = `${spec.path}?${buildQueryString(spec.params)}`;
  const hit = cache().get(key);
  if (hit && Date.now() - hit.at < ttlMs) {
    return hit.value as T;
  }
  const value = await neshanFetch<T>(service, spec, timeoutMs);
  const now = Date.now();
  for (const [k, v] of cache()) {
    if (now - v.at > ttlMs * 4) cache().delete(k);
  }
  cache().set(key, { at: now, value });
  return value;
}
