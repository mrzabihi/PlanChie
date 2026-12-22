/**
 * SR05 — destination catalog for discovery.
 *
 * A destination is a city the user is browsing for (not necessarily where
 * they are). Each destination carries its own IANA timezone so the list, the
 * map and the date/hour filters are evaluated in the DESTINATION's local
 * time, never the browser's or server's zone.
 *
 * Iran has used a single timezone (Asia/Tehran, UTC+3:30, no DST) since 2022,
 * so every Iranian destination resolves to the same zone today — but the
 * lookup is per-destination so a future non-Iranian destination only needs a
 * row here, not a code change.
 */
import { normalizeRegionName } from "../geo/iran-regions";
import { WEATHER_DESTINATIONS } from "./weather-catalog";

export interface DiscoveryDestination {
  id: string;
  cityFa: string;
  regionFa: string;
  lat: number;
  lng: number;
  /** IANA timezone of the destination. */
  tz: string;
}

/** Iran's single national timezone (no DST since 2022). */
export const IRAN_TZ = "Asia/Tehran";

export const DISCOVERY_DESTINATIONS: readonly DiscoveryDestination[] = WEATHER_DESTINATIONS.map(
  (d) => ({ ...d, tz: IRAN_TZ }),
);

/** Resolve a destination by its Persian city name (normalized). */
export function destinationByCity(
  city: string | null | undefined,
): DiscoveryDestination | undefined {
  if (!city) return undefined;
  const key = normalizeRegionName(city);
  return DISCOVERY_DESTINATIONS.find((d) => normalizeRegionName(d.cityFa) === key);
}

/** The destination's IANA timezone, or undefined when the city is unknown. */
export function tzForDestination(city: string | null | undefined): string | undefined {
  return destinationByCity(city)?.tz;
}
