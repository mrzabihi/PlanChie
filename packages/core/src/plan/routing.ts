/**
 * External routing deep links (owner directive 2026-12-13, spec §5.3).
 *
 * These are pure URL builders — no API key, no network call, no faking. They
 * produce the official deep-link formats for Google Maps and Waze so the plan
 * page can offer real "مسیریابی" options. Neshan routing is handled by the
 * in-site MapLibre component, not here.
 *
 * If a destination has no usable coordinates, the builders return null and the
 * caller must hide/disable that option (never emit a fake link).
 */

export interface Destination {
  lat: number | null;
  lng: number | null;
  /** Optional human label used as the destination query when coords are absent. */
  label?: string | null;
}

function validCoords(d: Destination): d is { lat: number; lng: number } {
  return (
    typeof d.lat === "number" &&
    typeof d.lng === "number" &&
    Number.isFinite(d.lat) &&
    Number.isFinite(d.lng) &&
    d.lat >= -90 &&
    d.lat <= 90 &&
    d.lng >= -180 &&
    d.lng <= 180
  );
}

/**
 * Google Maps directions URL. Uses the documented `dir_action=navigate` form so
 * it opens turn-by-turn navigation. Falls back to a search query when only a
 * label is available; returns null when there is nothing usable.
 * https://developers.google.com/maps/documentation/urls/get-started
 */
export function googleMapsUrl(d: Destination): string | null {
  if (validCoords(d)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${d.lat},${d.lng}&dir_action=navigate`;
  }
  const q = d.label?.trim();
  if (q) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}&dir_action=navigate`;
  }
  return null;
}

/**
 * Waze deep link. Waze only accepts coordinates (`ll=lat,lng`); it has no
 * address-query form, so a label-only destination returns null.
 * https://developers.google.com/waze/deeplinks
 */
export function wazeUrl(d: Destination): string | null {
  if (!validCoords(d)) return null;
  return `https://waze.com/ul?ll=${d.lat},${d.lng}&navigate=yes`;
}

/**
 * Neshan web directions link (opens the Neshan map at the destination). Neshan
 * has no public key-free deep-link spec for turn-by-turn, so this is a map
 * view link, not a routing promise. Returns null without coordinates.
 */
export function neshanUrl(d: Destination): string | null {
  if (!validCoords(d)) return null;
  return `https://neshan.org/maps/@${d.lat},${d.lng},16z`;
}

export interface RoutingOptions {
  google: string | null;
  waze: string | null;
  neshan: string | null;
}

/** All available routing options for a destination (null entries are hidden). */
export function routingOptions(d: Destination): RoutingOptions {
  return {
    google: googleMapsUrl(d),
    waze: wazeUrl(d),
    neshan: neshanUrl(d),
  };
}
