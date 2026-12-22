import type { DiscoveryFilters, DiscoveryWhen } from "./types";
import { isValidTimeZone } from "./readmodel";

const WHEN_VALUES: DiscoveryWhen[] = ["now", "tonight", "week", "soon"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parse the /api/discovery query string into DiscoveryFilters.
 *
 * Lives in core so the parsing rules — especially the traps around
 * `Number(null) === 0` and empty strings — are unit-tested, not just
 * exercised through the HTTP route.
 *
 * Guards:
 *   - lat/lng are only set when BOTH are present as non-empty finite numbers;
 *     a bare `?lat=` or a missing pair must NOT become (0,0) and silently
 *     hard-filter every plan away from the null island.
 *   - radiusKm is ignored unless lat/lng were accepted.
 *   - when is a strict whitelist; unknown values are dropped (no filter).
 *   - world is trimmed; blank is dropped.
 *   - limit is capped at 50.
 */
export function parseDiscoveryFilters(sp: URLSearchParams): DiscoveryFilters {
  const filters: DiscoveryFilters = {};

  const when = sp.get("when");
  if (when !== null && (WHEN_VALUES as string[]).includes(when)) {
    filters.when = when as DiscoveryWhen;
  }

  // SR05 — destination timezone + local date/hour. `date` takes precedence
  // over `when` in the readmodel; an invalid tz falls back to Tehran.
  const tz = sp.get("tz");
  if (tz !== null && tz.trim() !== "" && isValidTimeZone(tz.trim())) filters.tz = tz.trim();

  const date = sp.get("date");
  if (date !== null && DATE_RE.test(date.trim())) filters.date = date.trim();

  const hourRaw = sp.get("hour");
  if (hourRaw !== null && hourRaw.trim() !== "") {
    const hour = Number(hourRaw);
    if (Number.isInteger(hour) && hour >= 0 && hour <= 23) filters.hour = hour;
  }

  // SR05 — hard destination city (explicit choice). The soft saved-city
  // preference stays in `city` below.
  const destination = sp.get("destination");
  if (destination !== null && destination.trim() !== "") filters.destination = destination.trim();

  const latRaw = sp.get("lat");
  const lngRaw = sp.get("lng");
  if (latRaw !== null && lngRaw !== null && latRaw.trim() !== "" && lngRaw.trim() !== "") {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      filters.lat = lat;
      filters.lng = lng;
      const rRaw = sp.get("radiusKm");
      if (rRaw !== null && rRaw.trim() !== "") {
        const r = Number(rRaw);
        if (Number.isFinite(r) && r > 0) filters.radiusKm = r;
      }
    }
  }

  const world = sp.get("world");
  if (world !== null && world.trim() !== "") filters.world = world.trim();

  const delivery = sp.get("delivery");
  if (delivery === "onsite" || delivery === "online" || delivery === "hybrid") {
    filters.deliveryMode = delivery;
  }

  const price = sp.get("price");
  if (price === "free" || price === "paid") filters.price = price;

  if (sp.get("freeOnly") === "1") filters.freeOnly = true;

  const q = sp.get("q");
  if (q !== null && q.trim() !== "") filters.q = q.trim();

  // PR06 — soft city preference (no coordinates needed). Never a hard filter.
  const city = sp.get("city");
  if (city !== null && city.trim() !== "") filters.city = city.trim();

  const limitRaw = sp.get("limit");
  if (limitRaw !== null && limitRaw.trim() !== "") {
    const limit = Number(limitRaw);
    if (Number.isFinite(limit) && limit > 0) filters.limit = Math.min(limit, 50);
  }

  return filters;
}
