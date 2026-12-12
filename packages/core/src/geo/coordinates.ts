/**
 * Coordinate conventions — the single source of truth for the whole codebase.
 *
 *   • Neshan HTTP request params  → `"lat,lng"`   (latitude first)
 *   • Neshan route responses      → `[lng, lat]`  (longitude first)
 *   • MapLibre GL                 → `[lng, lat]`
 *
 * This module is pure (no environment, no fetch) and safe to import from
 * client or server. Do not invent a second converter anywhere else.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

/** MapLibre / Neshan-route order: `[longitude, latitude]`. */
export type LngLat = readonly [number, number];

export const LAT_MIN = -90;
export const LAT_MAX = 90;
export const LNG_MIN = -180;
export const LNG_MAX = 180;

export function isValidLat(lat: number): boolean {
  return Number.isFinite(lat) && lat >= LAT_MIN && lat <= LAT_MAX;
}

export function isValidLng(lng: number): boolean {
  return Number.isFinite(lng) && lng >= LNG_MIN && lng <= LNG_MAX;
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return isValidLat(lat) && isValidLng(lng);
}

/** `{lat, lng}` → `[lng, lat]` (MapLibre order). */
export function latLngToLngLat(lat: number, lng: number): LngLat {
  return [lng, lat];
}

/** `[lng, lat]` → `{lat, lng}`. */
export function lngLatToLatLng(lng: number, lat: number): LatLng {
  return { lat, lng };
}

/** `{lat, lng}` → `"lat,lng"` (Neshan request-param order). */
export function latLngToNeshan(lat: number, lng: number): string {
  return `${lat},${lng}`;
}

/** `[lng, lat]` → `"lat,lng"` (Neshan request-param order). */
export function lngLatToNeshan(lng: number, lat: number): string {
  return `${lat},${lng}`;
}

/**
 * Parse a Neshan `"lat,lng"` string (also tolerates `"lat, lng"`).
 * Returns `null` on any malformed / out-of-range input — never throws.
 */
export function parseLatLng(input: string | null | undefined): LatLng | null {
  if (!input) return null;
  const parts = input.split(",");
  if (parts.length !== 2) return null;
  const lat = Number(parts[0]?.trim());
  const lng = Number(parts[1]?.trim());
  if (!isValidLat(lat) || !isValidLng(lng)) return null;
  return { lat, lng };
}

/** `[lng, lat]` pair → `{lat, lng}` (validated). */
export function parseLngLat(pair: readonly unknown[] | null | undefined): LatLng | null {
  if (!pair || pair.length < 2) return null;
  const lng = Number(pair[0]);
  const lat = Number(pair[1]);
  if (!isValidLat(lat) || !isValidLng(lng)) return null;
  return { lat, lng };
}

/** Waypoint list → `"lat,lng|lat,lng|…"` for direction / trip / map-matching. */
export function waypointsToNeshan(points: readonly LatLng[]): string {
  return points.map((p) => latLngToNeshan(p.lat, p.lng)).join("|");
}

/** Parse a `"lat,lng|lat,lng"` string into points (drops invalid entries). */
export function parseWaypoints(input: string | null | undefined): LatLng[] {
  if (!input) return [];
  return input
    .split("|")
    .map((part) => parseLatLng(part))
    .filter((p): p is LatLng => p !== null);
}

/** Round to 6 decimals (≈0.1 m) to match the DB `numeric(9,6)` columns. */
export function roundLatLng(lat: number, lng: number, decimals = 6): LatLng {
  const f = 10 ** decimals;
  return { lat: Math.round(lat * f) / f, lng: Math.round(lng * f) / f };
}
