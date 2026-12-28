/**
 * Discovery readmodel — pure, deterministic, store-free.
 *
 * Every function here accepts an explicit `now` so tests can pin the clock.
 * Tehran calendar logic uses Intl with the Asia/Tehran timezone (UTC+3:30,
 * no DST since 2022) — never the server's local zone.
 */

import type { DiscoveryFilters, DiscoveryPlan, DiscoveryWhen } from "./types";
import { decodeCursor, discoveryQueryKey } from "./cursor";
import { scoreFields } from "../search/match";
import { normalizeRegionName } from "../geo/iran-regions";
import {
  DEFAULT_TZ,
  TEHRAN_TZ,
  dayKeyInTz,
  dayStartInTz,
  hourInTz,
  isValidTimeZone,
  weekendWindowInTz,
  windowEdgesInTz,
} from "./time";

export {
  DEFAULT_TZ,
  TEHRAN_TZ,
  dayKeyInTz,
  dayStartInTz,
  hourInTz,
  isValidTimeZone,
  weekendWindowInTz,
  windowEdgesInTz,
};

/** Great-circle distance in kilometres (haversine, ADR-0015). */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** A plan is within a bounding box around (lat,lng) with the given radius. */
export function withinRadius(
  plan: DiscoveryPlan,
  lat: number,
  lng: number,
  radiusKm: number,
): boolean {
  const v = plan.venue;
  if (v.lat === null || v.lng === null) return false;
  return haversineKm(lat, lng, v.lat, v.lng) <= radiusKm;
}

/**
 * Local (Asia/Tehran) calendar parts for an instant.
 * `dayKey` is YYYY-MM-DD in Tehran's local date — the grouping key for
 * «امروز»/«امشب»/«این هفته».
 */
export function tehranDay(ms: number): { dayKey: string; hour: number } {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: TEHRAN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt
      .formatToParts(new Date(ms))
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value]),
  );
  const hour = Number(parts.hour === "24" ? "0" : (parts.hour ?? "0"));
  return { dayKey: `${parts.year}-${parts.month}-${parts.day}`, hour };
}

/** Time windows in Tehran local time, as absolute epoch-ms edges. */
export function windowEdges(now: number): {
  dayStart: number;
  dayEnd: number;
  weekEnd: number;
  soonEnd: number;
} {
  // Tehran is a fixed UTC+3:30 offset — construct UTC edges directly.
  const TEHRAN_OFFSET_MS = 3.5 * 3600_000;
  const tehranNow = now + TEHRAN_OFFSET_MS;
  const dayStartTehran = Math.floor(tehranNow / 86_400_000) * 86_400_000;
  return {
    dayStart: dayStartTehran - TEHRAN_OFFSET_MS,
    dayEnd: dayStartTehran + 86_400_000 - TEHRAN_OFFSET_MS,
    weekEnd: dayStartTehran + 7 * 86_400_000 - TEHRAN_OFFSET_MS,
    soonEnd: dayStartTehran + 14 * 86_400_000 - TEHRAN_OFFSET_MS,
  };
}

/**
 * An event is historical when it ended more than 2 hours ago — the live rail
 * must never show yesterday's leftovers.
 */
export function isExpired(plan: DiscoveryPlan, now: number): boolean {
  if (plan.endsAt === null) return false;
  return Date.parse(plan.endsAt) < now - 2 * 3600_000;
}

/**
 * Time-live check on raw ISO bounds — shared by the discovery readmodel and
 * the calendar readmodel so "زنده" means exactly one thing everywhere.
 */
export function isLiveWindow(
  startsAt: string | null,
  endsAt: string | null,
  now: number,
): boolean {
  if (startsAt === null) return false;
  const s = Date.parse(startsAt);
  if (s > now) return false;
  if (endsAt !== null) return Date.parse(endsAt) > now;
  // No end time: still "live" for 3 hours after it starts (honest heuristic).
  return now - s < 3 * 3600_000;
}

export function isLive(plan: DiscoveryPlan, now: number): boolean {
  return isLiveWindow(plan.startsAt, plan.endsAt, now);
}

/** start times as epoch ms for stable comparisons. */
function startMs(plan: DiscoveryPlan, fallback: number): number {
  return plan.startsAt === null ? fallback : Date.parse(plan.startsAt);
}

/**
 * Internal: `bucketFor` with precomputed window edges. `windowEdgesInTz`
 * builds an Intl.DateTimeFormat, so calling it per record dominated the
 * 10k-record search budget; callers that loop over many plans compute the
 * edges once and reuse them.
 */
function bucketForEdges(
  plan: DiscoveryPlan,
  now: number,
  edges: { dayEnd: number; weekEnd: number; soonEnd: number },
): DiscoveryWhen | null {
  if (isExpired(plan, now)) return null;
  if (isLive(plan, now)) return "now";
  const s = startMs(plan, Number.POSITIVE_INFINITY);
  if (s < edges.dayEnd) return "tonight";
  if (s < edges.weekEnd) return "week";
  if (s < edges.soonEnd) return "soon";
  return null;
}

export function bucketFor(plan: DiscoveryPlan, now: number, tz: string = DEFAULT_TZ): DiscoveryWhen | null {
  return bucketForEdges(plan, now, windowEdgesInTz(now, tz));
}

/**
 * D03 — half-open session/window overlap: `start < windowEnd && end > windowStart`.
 * An unknown end is NOT invented: a plan without a valid end matches only when
 * its start falls inside the window.
 */
export function sessionOverlaps(
  plan: DiscoveryPlan,
  windowStart: number,
  windowEnd: number,
): boolean {
  if (plan.startsAt === null) return false;
  const s = Date.parse(plan.startsAt);
  if (!Number.isFinite(s)) return false;
  if (plan.endsAt === null) return s >= windowStart && s < windowEnd;
  const e = Date.parse(plan.endsAt);
  if (!Number.isFinite(e)) return s >= windowStart && s < windowEnd;
  return s < windowEnd && e > windowStart;
}

/**
 * D03 — «این آخر هفته»: the current or next Thursday+Friday window in the
 * destination timezone. Kept separate from `bucketFor` so the legacy
 * now/tonight/week/soon buckets stay unchanged.
 */
function isInWeekendWindow(plan: DiscoveryPlan, w: { start: number; end: number }): boolean {
  if (plan.startsAt === null) return false;
  const s = Date.parse(plan.startsAt);
  if (!Number.isFinite(s)) return false;
  return s >= w.start && s < w.end;
}

export function isInWeekend(plan: DiscoveryPlan, now: number, tz: string = DEFAULT_TZ): boolean {
  return isInWeekendWindow(plan, weekendWindowInTz(now, tz));
}

/** Searchable text of a plan — only fields that are safe to rank on. */
function searchableFields(plan: DiscoveryPlan): string[] {
  return [plan.title, plan.summary ?? "", plan.venue.venueName ?? "", plan.world ?? ""];
}

/**
 * Ranked match strength of a plan for a free-text query (SR02). 0 means the
 * plan does not match; higher is a stronger match (exact > prefix > substring
 * > token-fuzzy > trigram typo).
 */
export function planSearchScore(plan: DiscoveryPlan, query: string): number {
  return scoreFields(searchableFields(plan), query);
}

/** Whether a plan matches a free-text query (fuzzy, normalized). */
export function matchesQueryFilter(plan: DiscoveryPlan, query: string): boolean {
  return planSearchScore(plan, query) > 0;
}

/**
 * Filter + rank. Hard constraints are never violated (non-negotiable #6):
 * expired, non-public contexts, world and price filters, the radius, and the
 * free-text query are all hard. Ranking is a transparent score; the "why" is
 * derivable from the returned flags (live first, then soonest, then nearest).
 */
export function filterAndRank(plans: DiscoveryPlan[], filters: DiscoveryFilters, now: number): DiscoveryPlan[] {
  const out: DiscoveryPlan[] = [];
  const q = filters.q ? filters.q.trim() : "";
  // Hoist timezone-dependent window computation out of the per-record loop:
  // each `windowEdgesInTz`/`weekendWindowInTz` call builds an Intl formatter,
  // which dominated the 10k-record search budget when called per plan.
  const tz = filters.tz && isValidTimeZone(filters.tz) ? filters.tz : DEFAULT_TZ;
  const edges = windowEdgesInTz(now, tz);
  const weekend = weekendWindowInTz(now, tz);
  // SR02 — when a free-text query is present, a stronger match always ranks
  // ahead of a weaker one (exact > prefix > substring > token-fuzzy > typo).
  // Score each record ONCE here and reuse it for both the hard match filter
  // and the sort: scoring inside the comparator re-ran text normalization
  // O(n log n) times and dominated the 10k-record budget.
  const qScores = new Map<DiscoveryPlan, number>();
  for (const p of plans) {
    if (isExpired(p, now)) continue; // hard
    if (q !== "") {
      const score = planSearchScore(p, q);
      if (score <= 0) continue; // hard
      qScores.set(p, score);
    }
    if (filters.world !== undefined && filters.world !== "" && p.world !== filters.world) continue; // hard
    if (filters.deliveryMode !== undefined && p.deliveryMode !== filters.deliveryMode) continue; // hard
    // D03 — an unknown price is NOT free: it never matches an explicit price
    // lens and is excluded by `freeOnly`.
    const priceKnown = p.priceKnown !== false;
    if (filters.price !== undefined) {
      if (!priceKnown || p.priceModel !== filters.price) continue; // hard
    }
    if (filters.freeOnly === true && (!priceKnown || p.priceModel !== "free")) continue; // hard
    // SR05 — destination city is a HARD filter when explicitly chosen (the
    // soft saved-city preference stays in `city`).
    if (filters.destination !== undefined && filters.destination !== "") {
      const want = normalizeRegionName(filters.destination);
      if (p.venue.city === null || normalizeRegionName(p.venue.city) !== want) continue; // hard
    }
    // SR05 — date/hour are evaluated in the DESTINATION timezone, never the
    // browser/server local zone. `date` takes precedence over `when`.
    if (filters.date !== undefined && filters.date !== "") {
      if (p.startsAt === null) continue; // hard
      if (dayKeyInTz(Date.parse(p.startsAt), tz) !== filters.date) continue; // hard
    } else if (filters.when !== undefined) {
      // D03 — «این آخر هفته» is its own lens (current/next Thu+Fri), kept
      // separate from the legacy now/tonight/week/soon buckets.
      if (filters.when === "weekend") {
        if (!isInWeekendWindow(p, weekend)) continue; // hard
      } else if (bucketForEdges(p, now, edges) !== filters.when) continue; // hard
    }
    if (filters.hour !== undefined) {
      if (p.startsAt === null) continue; // hard
      if (hourInTz(Date.parse(p.startsAt), tz) !== filters.hour) continue; // hard
    }
    if (filters.lat !== undefined && filters.lng !== undefined) {
      const r = filters.radiusKm ?? 25;
      const hasCoords = p.venue.lat !== null && p.venue.lng !== null;
      // Hard bbox only for place-bound experiences; online delivery reaches
      // the user wherever they are, so it survives a radius lens.
      if (hasCoords && !withinRadius(p, filters.lat, filters.lng, r)) continue;
    }
    // D02 — record kinds (event / plan / venue). Empty = all.
    if (filters.kinds !== undefined && filters.kinds.length > 0) {
      const kind = p.kind ?? "plan";
      if (!filters.kinds.includes(kind)) continue; // hard
    }
    // D02 — category ids (world ids). Empty = all.
    if (filters.categoryIds !== undefined && filters.categoryIds.length > 0) {
      if (p.world === null || !filters.categoryIds.includes(p.world)) continue; // hard
    }
    // D02 — half-open time window [from, to) as ISO instants.
    if (filters.from !== undefined || filters.to !== undefined) {
      const fromMs = filters.from !== undefined ? Date.parse(filters.from) : Number.NEGATIVE_INFINITY;
      const toMs = filters.to !== undefined ? Date.parse(filters.to) : Number.POSITIVE_INFINITY;
      if (!sessionOverlaps(p, fromMs, toMs)) continue; // hard
    }
    // D02 — spatial scope (city / bounds / radius). Bounds is
    // [west, south, east, north]; online delivery survives a spatial lens.
    if (filters.scope !== undefined) {
      const scope = filters.scope;
      if (scope.kind === "bounds") {
        const [west, south, east, north] = scope.bbox;
        const hasCoords = p.venue.lat !== null && p.venue.lng !== null;
        if (hasCoords) {
          const lat = p.venue.lat as number;
          const lng = p.venue.lng as number;
          if (lng < west || lng > east || lat < south || lat > north) continue; // hard
        }
      } else if (scope.kind === "radius") {
        const hasCoords = p.venue.lat !== null && p.venue.lng !== null;
        if (hasCoords) {
          const km = scope.radiusM / 1000;
          if (!withinRadius(p, scope.center.lat, scope.center.lng, km)) continue; // hard
        }
      }
      // scope.kind === "city" is a no-coordinate scope: no spatial cut here.
    }
    out.push(p);
  }
  // Soft preferences (PR06): interests and the saved city only reorder the
  // already-hard-filtered pool — they never remove a plan. The order is
  // transparent: live → liked world → saved city → soonest → nearest.
  const liked = new Set((filters.interests ?? []).filter(Boolean));
  const cityKey = filters.city ? normalizeRegionName(filters.city) : "";
  const interestHit = (p: DiscoveryPlan): number =>
    p.world !== null && liked.has(p.world) ? 1 : 0;
  const cityHit = (p: DiscoveryPlan): number =>
    cityKey !== "" && p.venue.city !== null && normalizeRegionName(p.venue.city) === cityKey ? 1 : 0;

  // SR02 — when a free-text query is present, a stronger match always ranks
  // ahead of a weaker one (exact > prefix > substring > token-fuzzy > typo).
  // `qScores` was filled once in the filter loop above; the comparator only
  // reads it.
  const qScore = (p: DiscoveryPlan): number => qScores.get(p) ?? 0;

  // D02 — explicit sort mode. `soonest` (default) is the transparent legacy
  // ranking; `distance` needs an origin (falls back to soonest without one);
  // `recommended` is the soft-preference ranking (interests + saved city).
  const sortMode = filters.sort ?? "soonest";
  const origin = filters.origin;
  const distOf = (p: DiscoveryPlan): number => {
    if (origin === undefined) return Number.POSITIVE_INFINITY;
    if (p.venue.lat === null || p.venue.lng === null) return Number.POSITIVE_INFINITY;
    return haversineKm(origin.lat, origin.lng, p.venue.lat, p.venue.lng);
  };

  out.sort((a, b) => {
    const qa = qScore(a);
    const qb = qScore(b);
    if (qa !== qb) return qb - qa; // stronger text match first
    if (sortMode === "distance" && origin !== undefined) {
      const da = distOf(a);
      const db = distOf(b);
      if (da !== db) return da - db; // nearest first
    }
    const la = isLive(a, now) ? 1 : 0;
    const lb = isLive(b, now) ? 1 : 0;
    if (la !== lb) return lb - la; // live first
    // Soft preferences reorder by default (legacy PR06 behaviour) and in
    // `recommended`; an explicit `soonest`/`distance` sort opts out of them.
    if (sortMode === "recommended" || filters.sort === undefined) {
      const ia = interestHit(a);
      const ib = interestHit(b);
      if (ia !== ib) return ib - ia; // liked world next (soft)
      const ca = cityHit(a);
      const cb = cityHit(b);
      if (ca !== cb) return cb - ca; // saved city next (soft)
    }
    const sa = startMs(a, Number.POSITIVE_INFINITY);
    const sb = startMs(b, Number.POSITIVE_INFINITY);
    if (sa !== sb) return sa - sb; // soonest next
    const dda = a.distanceKm ?? Number.POSITIVE_INFINITY;
    const ddb = b.distanceKm ?? Number.POSITIVE_INFINITY;
    if (dda !== ddb) return dda - ddb;
    // D02 — stable id tie-break so equal-time records never reorder between
    // requests (filter-dependent cursor stability).
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  // D02 — filter-bound cursor: the cursor is an offset into the stable,
  // filter-dependent order. A cursor from a different filter set is ignored
  // (decodeCursor returns null → first page).
  const key = discoveryQueryKey(filters);
  const offset = decodeCursor(filters.cursor, key) ?? 0;
  const paged = offset > 0 ? out.slice(offset) : out;
  return filters.limit && filters.limit > 0 ? paged.slice(0, filters.limit) : paged;
}

/**
 * Annotate distanceKm for every item when the caller gave a centre.
 * Online experiences (no coords) just keep no distance.
 */
export function withDistance(plans: DiscoveryPlan[], lat: number, lng: number): DiscoveryPlan[] {
  return plans.map((p) => {
    if (p.venue.lat === null || p.venue.lng === null) return p;
    return { ...p, distanceKm: Math.round(haversineKm(lat, lng, p.venue.lat, p.venue.lng) * 10) / 10 };
  });
}

/** Counts per bucket for the «الان/امشب/این هفته» header strip. */
export function bucketCounts(plans: DiscoveryPlan[], now: number, tz: string = DEFAULT_TZ): { now: number; tonight: number; week: number; soon: number } {
  const counts = { now: 0, tonight: 0, week: 0, soon: 0 };
  for (const p of plans) {
    const b = bucketFor(p, now, tz);
    // `bucketFor` never returns "weekend" (that bucket is counted separately
    // by `weekendCount`); guard keeps the index type-safe.
    if (b !== null && b !== "weekend") counts[b] += 1;
  }
  return counts;
}

/** D03 — count of plans in the current/next Thursday+Friday weekend window. */
export function weekendCount(plans: DiscoveryPlan[], now: number, tz: string = DEFAULT_TZ): number {
  let n = 0;
  for (const p of plans) {
    if (isInWeekend(p, now, tz)) n += 1;
  }
  return n;
}