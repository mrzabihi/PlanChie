import type { NeshanErrorCode } from "./errors";
import type { LatLng } from "./coordinates";
import type { RegionEntry } from "./region";

export type { RegionEntry };

/**
 * Provider-agnostic location intelligence contracts.
 *
 * Pure types + tiny helpers only (no fetch, no DOM, no env) so this module is
 * safe to import from client or server. The Neshan adapter lives in
 * `neshan-adapter.ts`; future providers (OSM/Valhalla/…) implement the same
 * interfaces and register in `registry.ts`.
 */

export type GeoService = "search" | "geocoding" | "routing" | "region";

/** Error codes: the Neshan taxonomy plus governance-only codes. */
export type GeoErrorCode = NeshanErrorCode | "BUDGET_EXCEEDED" | "CIRCUIT_OPEN";

export interface GeoError {
  code: GeoErrorCode;
  /** Upstream HTTP status when known, otherwise null. */
  status: number | null;
  message_fa: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface PlaceResult {
  title: string;
  address: string;
  lat: number;
  lng: number;
}

export interface ReverseResult {
  formattedAddress: string;
  neighbourhood?: string;
  city?: string;
  state?: string;
  municipalityZone?: string;
  inTrafficZone?: boolean;
  inOddEvenZone?: boolean;
}

export interface RouteLeg {
  encodedPolyline: string;
  distanceMeters: number;
  durationSeconds: number;
  durationText: string;
}

export interface RouteResult {
  routes: RouteLeg[];
}

export type GeoMode = "car" | "motorcycle";

export interface DirectionsRequest {
  origin: GeoPoint;
  destination: GeoPoint;
  mode?: GeoMode;
  alternative?: boolean;
  waypoints?: GeoPoint[];
  avoidTrafficZone?: boolean;
  avoidOddEvenZone?: boolean;
}

/** Discriminated result returned by every provider method. */
export type ProviderResult<T> =
  | {
      ok: true;
      data: T;
      provider: string;
      cached: boolean;
      latencyMs: number;
    }
  | {
      ok: false;
      error: GeoError;
      provider: string;
      latencyMs: number;
    };

/** Thrown by a transport when an upstream call fails. */
export class GeoTransportError extends Error {
  readonly code: GeoErrorCode;
  readonly status: number | null;
  constructor(code: GeoErrorCode, status: number | null = null, message?: string) {
    super(message ?? code);
    this.name = "GeoTransportError";
    this.code = code;
    this.status = status;
  }
}

export interface GeocodingProvider {
  search(term: string, center: GeoPoint): Promise<ProviderResult<PlaceResult[]>>;
  geocode(address: string): Promise<ProviderResult<unknown>>;
  reverse(point: GeoPoint): Promise<ProviderResult<ReverseResult | null>>;
}

export interface RoutingProvider {
  directions(req: DirectionsRequest): Promise<ProviderResult<RouteResult>>;
}

export interface RegionProvider {
  provinces(): Promise<ProviderResult<RegionEntry[]>>;
  cities(provinceId: number | string): Promise<ProviderResult<RegionEntry[]>>;
}

/** A vendor bundle: one provider id with the services it supports. */
export interface LocationProvider {
  id: string;
  displayName: string;
  /** True when the provider has credentials configured. */
  configured: boolean;
  /** Capability: which services this provider implements. */
  services: Record<GeoService, boolean>;
  /** Per-service enabled state (admin kill-switches). */
  enabled: Record<GeoService, boolean>;
  geocoding?: GeocodingProvider;
  routing?: RoutingProvider;
  region?: RegionProvider;
}

/** Map display provider descriptor (renderer + style). */
export interface MapProvider {
  id: string;
  displayName: string;
  renderer: "maplibre" | "leaflet";
  capabilities: {
    vector: boolean;
    rtl: boolean;
    offline: boolean;
  };
}

/** Tile/style source descriptor for the renderer. */
export interface TileProvider {
  id: string;
  styleUrl: string;
  attribution: string;
  requiresKey: boolean;
}

/** True for failures worth trying the next provider for. */
export function isRetryableGeoError(code: GeoErrorCode): boolean {
  return (
    code === "TIMEOUT" ||
    code === "UPSTREAM_ERROR" ||
    code === "RATE_LIMITED" ||
    code === "LIMIT_EXCEEDED" ||
    code === "CIRCUIT_OPEN"
  );
}

/** Convenience: build a `GeoPoint` from a `LatLng`. */
export function toGeoPoint(p: LatLng): GeoPoint {
  return { lat: p.lat, lng: p.lng };
}
