import type { GeoCache } from "./cache";
import type { Governance } from "./governance";
import {
  isRetryableGeoError,
  type DirectionsRequest,
  type GeoError,
  type GeoErrorCode,
  type GeoPoint,
  type GeoService,
  type LocationProvider,
  type PlaceResult,
  type ProviderResult,
  type RegionEntry,
  type ReverseResult,
  type RouteResult,
} from "./providers";

/**
 * Provider registry + failover + cache + governance orchestration.
 *
 * Pure (no env, no fetch): the web layer constructs it with the Neshan adapter
 * and the process-wide cache/governance singletons. A second provider is added
 * by registering another `LocationProvider` — no call-site changes.
 */

export interface GeoRegistryOptions {
  providers: LocationProvider[];
  cache: GeoCache;
  governance: Governance;
  now?: () => number;
}

export interface GeoExecutionMeta {
  provider: string;
  cached: boolean;
  latencyMs: number;
}

export type GeoOutcome<T> =
  | ({ ok: true; data: T } & GeoExecutionMeta)
  | ({ ok: false; error: GeoError } & GeoExecutionMeta);

/** Cache TTLs per service (ms). Routing is never cached (live traffic). */
export const GEO_CACHE_TTL_MS: Record<GeoService, number> = {
  search: 60 * 60_000,
  geocoding: 60 * 60_000,
  region: 7 * 24 * 60 * 60_000,
  routing: 0,
};

function errorResult<T>(
  error: GeoError,
  provider: string,
  latencyMs: number,
): GeoOutcome<T> {
  return { ok: false, error, provider, cached: false, latencyMs };
}

export interface GeoRegistry {
  providers(): LocationProvider[];
  search(term: string, center: GeoPoint): Promise<GeoOutcome<PlaceResult[]>>;
  geocode(address: string): Promise<GeoOutcome<unknown>>;
  reverse(point: GeoPoint): Promise<GeoOutcome<ReverseResult | null>>;
  directions(req: DirectionsRequest): Promise<GeoOutcome<RouteResult>>;
  provinces(): Promise<GeoOutcome<RegionEntry[]>>;
  cities(provinceId: number | string): Promise<GeoOutcome<RegionEntry[]>>;
}

export function createGeoRegistry(opts: GeoRegistryOptions): GeoRegistry {
  const now = opts.now ?? (() => Date.now());
  const { cache, governance } = opts;

  function providersFor(service: GeoService): LocationProvider[] {
    return opts.providers.filter((p) => p.services[service]);
  }

  /**
   * Run one logical call across providers in order:
   * cache → budget → circuit → provider → record.
   */
  async function execute<T>(
    service: GeoService,
    cacheKey: string,
    call: (provider: LocationProvider) => Promise<ProviderResult<T>> | undefined,
  ): Promise<GeoOutcome<T>> {
    const started = now();
    const ttl = GEO_CACHE_TTL_MS[service];

    if (ttl > 0) {
      const hit = cache.get<T>(cacheKey, ttl);
      if (hit !== undefined) {
        governance.recordCacheHit(service);
        return { ok: true, data: hit, provider: "cache", cached: true, latencyMs: 0 };
      }
      governance.recordCacheMiss(service);
    }

    const candidates = providersFor(service);
    if (candidates.length === 0) {
      return errorResult(
        {
          code: "NOT_CONFIGURED",
          status: 503,
          message_fa: "سرویس نقشه هنوز پیکربندی نشده است",
        },
        "none",
        now() - started,
      );
    }

    const budget = governance.checkBudget(service);
    if (budget) {
      governance.recordBudgetRejected(service);
      return errorResult(
        {
          code: "BUDGET_EXCEEDED",
          status: 429,
          message_fa: "سقف روزانهٔ درخواست‌های سرویس نقشه پر شده است",
        },
        "governance",
        now() - started,
      );
    }

    let lastError: GeoError | null = null;
    let lastProvider = "none";

    for (const provider of candidates) {
      if (!provider.configured) {
        lastError = {
          code: "NOT_CONFIGURED",
          status: 503,
          message_fa: "سرویس نقشه هنوز پیکربندی نشده است",
        };
        lastProvider = provider.id;
        continue;
      }

      const circuit = governance.checkCircuit(provider.id, service);
      if (circuit) {
        governance.recordCircuitRejected(service);
        lastError = {
          code: "CIRCUIT_OPEN",
          status: 503,
          message_fa: "سرویس نقشه موقتاً به‌دلیل خطاهای پیاپی در دسترس نیست",
        };
        lastProvider = provider.id;
        continue;
      }

      if (!provider.enabled[service]) {
        lastError = {
          code: "SERVICE_DISABLED",
          status: 503,
          message_fa: "این سرویس نقشه در پنل مدیریت غیرفعال شده است",
        };
        lastProvider = provider.id;
        continue;
      }

      const pending = call(provider);
      if (!pending) {
        lastError = {
          code: "SERVICE_DISABLED",
          status: 503,
          message_fa: "این سرویس نقشه در پنل مدیریت غیرفعال شده است",
        };
        lastProvider = provider.id;
        continue;
      }

      const result = await pending;
      if (result.ok) {
        governance.recordSuccess(provider.id, service);
        if (ttl > 0) cache.set(cacheKey, result.data, ttl);
        return {
          ok: true,
          data: result.data,
          provider: provider.id,
          cached: false,
          latencyMs: now() - started,
        };
      }

      governance.recordFailure(provider.id, service, result.error.code);
      lastError = result.error;
      lastProvider = provider.id;
      if (!isRetryableGeoError(result.error.code)) {
        return errorResult(result.error, provider.id, now() - started);
      }
    }

    return errorResult(
      lastError ?? {
        code: "NOT_CONFIGURED",
        status: 503,
        message_fa: "سرویس نقشه هنوز پیکربندی نشده است",
      },
      lastProvider,
      now() - started,
    );
  }

  return {
    providers() {
      return opts.providers;
    },
    search(term, center) {
      return execute("search", `search:${term.trim()}:${center.lat}:${center.lng}`, (p) =>
        p.geocoding?.search(term, center),
      );
    },
    geocode(address) {
      return execute("geocoding", `geocode:${address.trim()}`, (p) =>
        p.geocoding?.geocode(address),
      );
    },
    reverse(point) {
      return execute("geocoding", `reverse:${point.lat}:${point.lng}`, (p) =>
        p.geocoding?.reverse(point),
      );
    },
    directions(req) {
      const key = `directions:${req.origin.lat},${req.origin.lng}:${req.destination.lat},${req.destination.lng}:${req.mode ?? "car"}:${req.alternative ?? true}`;
      return execute("routing", key, (p) => p.routing?.directions(req));
    },
    provinces() {
      return execute("region", "region:provinces", (p) => p.region?.provinces());
    },
    cities(provinceId) {
      return execute("region", `region:cities:${provinceId}`, (p) =>
        p.region?.cities(provinceId),
      );
    },
  };
}

/** Map a `GeoErrorCode` to the HTTP status the proxy should return. */
export function geoHttpStatus(code: GeoErrorCode): number {
  switch (code) {
    case "INVALID_ARGUMENT":
    case "COORD_PARSE":
      return 400;
    case "NO_ROUTE":
      return 422;
    case "LIMIT_EXCEEDED":
    case "RATE_LIMITED":
    case "BUDGET_EXCEEDED":
      return 429;
    case "NOT_CONFIGURED":
    case "SERVICE_DISABLED":
    case "CIRCUIT_OPEN":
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
