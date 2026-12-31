import type {
  DiscoveryFilters,
  DiscoveryKind,
  DiscoveryScope,
  DiscoverySort,
  DiscoveryWhen,
} from "./types";
import { isValidTimeZone } from "./readmodel";

const WHEN_VALUES: DiscoveryWhen[] = ["now", "tonight", "week", "soon", "weekend"];
const KIND_VALUES: DiscoveryKind[] = ["event", "plan", "venue"];
const SORT_VALUES: DiscoverySort[] = ["soonest", "distance", "recommended"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse a comma-separated list, trimming and dropping blanks. */
function parseList(raw: string | null): string[] {
  if (raw === null) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s !== "");
}

/** Parse an ISO instant; returns undefined when unparseable. */
function parseInstant(raw: string | null): string | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const ms = Date.parse(raw.trim());
  if (!Number.isFinite(ms)) return undefined;
  return new Date(ms).toISOString();
}

/**
 * D02 — parse the spatial scope. `bounds` is [west, south, east, north].
 * `radius` needs a finite centre and a positive radius. Invalid input is
 * dropped (no scope) rather than silently becoming a zero-area filter.
 */
function parseScope(sp: URLSearchParams): DiscoveryScope | undefined {
  const kind = sp.get("scope");
  if (kind === "city") return { kind: "city" };
  if (kind === "bounds") {
    const raw = sp.get("bbox");
    if (raw === null) return undefined;
    const parts = raw.split(",").map((s) => Number(s.trim()));
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return undefined;
    const [west, south, east, north] = parts as [number, number, number, number];
    if (west >= east || south >= north) return undefined;
    return { kind: "bounds", bbox: [west, south, east, north] };
  }
  if (kind === "radius") {
    const latRaw = sp.get("lat");
    const lngRaw = sp.get("lng");
    const rRaw = sp.get("radiusKm");
    if (latRaw === null || lngRaw === null || rRaw === null) return undefined;
    if (latRaw.trim() === "" || lngRaw.trim() === "" || rRaw.trim() === "") return undefined;
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    const radiusKm = Number(rRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(radiusKm)) return undefined;
    if (radiusKm <= 0) return undefined;
    return { kind: "radius", center: { lat, lng }, radiusM: radiusKm * 1000 };
  }
  return undefined;
}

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

  // D02 — spatial scope (city / bounds / radius). Alternatives, never both.
  const scope = parseScope(sp);
  if (scope !== undefined) filters.scope = scope;

  // D02 — record kinds (whitelist; unknown values dropped).
  const kinds = parseList(sp.get("kinds")).filter((k): k is DiscoveryKind =>
    (KIND_VALUES as string[]).includes(k),
  );
  if (kinds.length > 0) filters.kinds = kinds;

  // D02 — category ids (world ids), comma-separated.
  const categoryIds = parseList(sp.get("categoryIds"));
  if (categoryIds.length > 0) filters.categoryIds = categoryIds;

  // D02 — half-open time window [from, to) as ISO instants.
  const from = parseInstant(sp.get("from"));
  if (from !== undefined) filters.from = from;
  const to = parseInstant(sp.get("to"));
  if (to !== undefined) filters.to = to;

  // D02 — explicit sort mode (whitelist).
  const sort = sp.get("sort");
  if (sort !== null && (SORT_VALUES as string[]).includes(sort)) {
    filters.sort = sort as DiscoverySort;
  }

  // D02 — ranking origin, independent of the spatial scope.
  const originLatRaw = sp.get("originLat");
  const originLngRaw = sp.get("originLng");
  if (
    originLatRaw !== null &&
    originLngRaw !== null &&
    originLatRaw.trim() !== "" &&
    originLngRaw.trim() !== ""
  ) {
    const lat = Number(originLatRaw);
    const lng = Number(originLngRaw);
    if (Number.isFinite(lat) && Number.isFinite(lng)) filters.origin = { lat, lng };
  }

  // D02 — opaque cursor for the next page (filter-bound).
  const cursor = sp.get("cursor");
  if (cursor !== null && cursor.trim() !== "") filters.cursor = cursor.trim();

  return filters;
}
