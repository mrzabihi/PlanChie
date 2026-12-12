import type { NeshanEndpointSpec } from "./http";
import { parseLngLat } from "./coordinates";

/**
 * Neshan place search (`GET /v3/search`). The `q` parameter is a URL-encoded
 * JSON object `{ term, center: { latitude, longitude } }` (verified from the
 * official docs). Returns up to 30 results.
 */

export interface NeshanSearchItem {
  title?: string;
  address?: string;
  region?: string;
  type?: string;
  category?: string;
  location?: { x?: number; y?: number };
}

/** Normalized, client-safe search result. */
export interface SearchResult {
  title: string;
  address: string;
  lat: number;
  lng: number;
}

export function searchRequestSpec(
  term: string,
  lat: number,
  lng: number,
): NeshanEndpointSpec {
  const q = JSON.stringify({
    term: term.trim(),
    center: { latitude: lat, longitude: lng },
  });
  return { path: "/v3/search", params: { q } };
}

/** Defensive normalizer — drops malformed items, never throws. */
export function parseSearchResponse(raw: unknown): SearchResult[] {
  if (!raw || typeof raw !== "object") return [];
  const items = (raw as { items?: unknown }).items;
  if (!Array.isArray(items)) return [];

  const out: SearchResult[] = [];
  for (const it of items) {
    if (!it || typeof it !== "object") continue;
    const item = it as NeshanSearchItem;
    const ll = parseLngLat([item.location?.x, item.location?.y]);
    if (!ll) continue;
    out.push({
      title: item.title?.trim() || "بدون نام",
      address: item.address?.trim() || "",
      lat: ll.lat,
      lng: ll.lng,
    });
  }
  return out;
}
