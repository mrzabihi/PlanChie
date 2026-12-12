import type { NeshanEndpointSpec } from "./http";

/**
 * Forward + reverse geocoding.
 *
 * Reverse (`GET /v5/reverse`) field names follow the owner's doc research and
 * are flagged for confirmation against a live key. Forward geocoding
 * (`GET /geocoding/v1`) is implemented as a passthrough builder; its exact
 * response shape is confirmed at live test time, not fabricated here.
 */

export interface ReverseGeocodeResult {
  formattedAddress: string;
  neighbourhood?: string;
  city?: string;
  state?: string;
  municipalityZone?: string;
  inTrafficZone?: boolean;
  inOddEvenZone?: boolean;
}

export function reverseRequestSpec(lat: number, lng: number): NeshanEndpointSpec {
  return { path: "/v5/reverse", params: { lat, lng } };
}

export function parseReverseResponse(raw: unknown): ReverseGeocodeResult | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
  const bool = (v: unknown): boolean | undefined => (typeof v === "boolean" ? v : undefined);
  const formattedAddress = str(r.formatted_address) ?? "";
  if (!formattedAddress) return null;
  return {
    formattedAddress,
    neighbourhood: str(r.neighbourhood),
    city: str(r.city),
    state: str(r.state),
    municipalityZone: str(r.municipality_zone),
    inTrafficZone: bool(r.in_traffic_zone),
    inOddEvenZone: bool(r.in_odd_even_zone),
  };
}

export function geocodeRequestSpec(address: string): NeshanEndpointSpec {
  const json = JSON.stringify({ address: address.trim() });
  return { path: "/geocoding/v1", params: { json } };
}
