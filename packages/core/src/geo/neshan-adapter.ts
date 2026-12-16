import {
  buildNeshanRequest,
  buildQueryString,
  type NeshanEndpointSpec,
} from "./http";
import { neshanError, neshanStatusToCode, type NeshanErrorCode } from "./errors";
import { readNeshanConfig, type NeshanConfig, type NeshanService } from "./config";
import { searchRequestSpec, parseSearchResponse } from "./search";
import {
  geocodeRequestSpec,
  parseReverseResponse,
  reverseRequestSpec,
} from "./geocoding";
import { directionRequestSpec, parseDirectionResponse } from "./routing";
import {
  citiesRequestSpec,
  parseRegionList,
  provincesRequestSpec,
} from "./region";
import {
  GeoTransportError,
  type DirectionsRequest,
  type GeoError,
  type GeoErrorCode,
  type GeoPoint,
  type GeoService,
  type GeocodingProvider,
  type LocationProvider,
  type PlaceResult,
  type ProviderResult,
  type RegionEntry,
  type RegionProvider,
  type ReverseResult,
  type RouteResult,
  type RoutingProvider,
} from "./providers";

/**
 * Neshan implementation of the provider-agnostic contracts.
 *
 * The pure request builders/parsers in this folder are reused unchanged; this
 * adapter only adds the transport boundary (injected, so tests can supply a
 * fake) and maps Neshan errors onto `GeoError`.
 */

export type NeshanTransport = (
  service: NeshanService,
  spec: NeshanEndpointSpec,
  timeoutMs?: number,
) => Promise<unknown>;

export interface NeshanAdapterOptions {
  transport: NeshanTransport;
  /** Config reader — defaults to env; tests can inject a fixed config. */
  readConfig?: () => NeshanConfig;
  now?: () => number;
}

function toGeoError(code: GeoErrorCode, status: number | null = null): GeoError {
  if (code === "BUDGET_EXCEEDED" || code === "CIRCUIT_OPEN") {
    return {
      code,
      status,
      message_fa:
        code === "BUDGET_EXCEEDED"
          ? "سقف روزانهٔ درخواست‌های سرویس نقشه پر شده است"
          : "سرویس نقشه موقتاً به‌دلیل خطاهای پیاپی در دسترس نیست",
    };
  }
  const e = neshanError(code as NeshanErrorCode, status);
  return { code: e.code, status: e.status, message_fa: e.message_fa };
}

function errorFromUnknown(err: unknown): GeoError {
  if (err instanceof GeoTransportError) {
    return toGeoError(err.code, err.status);
  }
  if (err && typeof err === "object") {
    const e = err as { code?: unknown; status?: unknown; message_fa?: unknown };
    if (typeof e.code === "string") {
      return {
        code: e.code as GeoErrorCode,
        status: typeof e.status === "number" ? e.status : null,
        message_fa:
          typeof e.message_fa === "string" ? e.message_fa : toGeoError(e.code as GeoErrorCode).message_fa,
      };
    }
  }
  return toGeoError("UNKNOWN");
}

export function createNeshanAdapter(opts: NeshanAdapterOptions): LocationProvider {
  const now = opts.now ?? (() => Date.now());
  const readConfig = opts.readConfig ?? (() => readNeshanConfig());

  async function run<T>(
    service: NeshanService,
    spec: NeshanEndpointSpec,
    parse: (raw: unknown) => T,
  ): Promise<ProviderResult<T>> {
    const started = now();
    try {
      const raw = await opts.transport(service, spec);
      return {
        ok: true,
        data: parse(raw),
        provider: "neshan",
        cached: false,
        latencyMs: now() - started,
      };
    } catch (err) {
      return {
        ok: false,
        error: errorFromUnknown(err),
        provider: "neshan",
        latencyMs: now() - started,
      };
    }
  }

  const geocoding: GeocodingProvider = {
    search(term: string, center: GeoPoint): Promise<ProviderResult<PlaceResult[]>> {
      return run("search", searchRequestSpec(term, center.lat, center.lng), (raw) =>
        parseSearchResponse(raw),
      );
    },
    geocode(address: string): Promise<ProviderResult<unknown>> {
      return run("geocoding", geocodeRequestSpec(address), (raw) => raw);
    },
    reverse(point: GeoPoint): Promise<ProviderResult<ReverseResult | null>> {
      return run("geocoding", reverseRequestSpec(point.lat, point.lng), (raw) =>
        parseReverseResponse(raw),
      );
    },
  };

  const routing: RoutingProvider = {
    directions(req: DirectionsRequest): Promise<ProviderResult<RouteResult>> {
      return run(
        "routing",
        directionRequestSpec({
          origin: req.origin,
          destination: req.destination,
          vehicle: req.mode ?? "car",
          alternative: req.alternative ?? true,
          waypoints: req.waypoints,
          avoidTrafficZone: req.avoidTrafficZone,
          avoidOddEvenZone: req.avoidOddEvenZone,
        }),
        (raw) => parseDirectionResponse(raw),
      );
    },
  };

  const region: RegionProvider = {
    provinces(): Promise<ProviderResult<RegionEntry[]>> {
      return run("region", provincesRequestSpec(), (raw) => parseRegionList(raw));
    },
    cities(provinceId: number | string): Promise<ProviderResult<RegionEntry[]>> {
      return run("region", citiesRequestSpec(provinceId), (raw) => parseRegionList(raw));
    },
  };

  const config = readConfig();
  const enabled: Record<GeoService, boolean> = {
    search: config.services.search,
    geocoding: config.services.geocoding,
    routing: config.services.routing,
    region: config.services.region,
  };

  return {
    id: "neshan",
    displayName: "نشان",
    configured: config.configured,
    // Neshan implements all four services; `enabled` carries the admin toggles.
    services: { search: true, geocoding: true, routing: true, region: true },
    enabled,
    geocoding,
    routing,
    region,
  };
}

/** Expose the Neshan request builder for callers that need the raw URL. */
export function neshanRequestFor(
  config: NeshanConfig,
  spec: NeshanEndpointSpec,
): { url: string; headers: Record<string, string> } {
  return buildNeshanRequest(config.baseUrl, spec, config.serviceKey ?? "");
}

/** Cache key for an endpoint spec (never includes the key). */
export function neshanCacheKey(spec: NeshanEndpointSpec): string {
  return `${spec.path}?${buildQueryString(spec.params)}`;
}

/** Re-export for convenience in the web layer. */
export { neshanStatusToCode };
