/**
 * Discovery source seam — one function, two backends.
 *
 * demo (isDevNoDbMode): demo-week constellation + published public dev plans.
 * live: the PG read path. It is NOT wired yet — the API answers honestly
 * with dataWired:false instead of pretending (non-negotiable #5; no
 * untested data path may be called "ready").
 */

import { isDevNoDbMode } from "../dev-mode";
import type { DiscoveryFilters, DiscoveryPlan, DiscoveryResult } from "./types";
import { bucketCounts, filterAndRank, isLive, weekendCount, withDistance } from "./readmodel";
import { decodeCursor, encodeCursor, discoveryQueryKey } from "./cursor";
import { surpriseMe, type SurpriseResult } from "./surprise";
import { devListPublishedPublic, type DevPlan } from "../plan/dev-store";
import { applyFixtureImport, hasImportedFixtures } from "../admin/fixture-import";

/**
 * Dev convenience: on the first discovery read, import the legacy demo-week
 * fixtures into the plan store (idempotent, stable keys). After that the
 * store is the single source of truth — the hardcoded array is never merged
 * with live results (directive §4). An admin delete is a tombstone, so a
 * re-import never resurrects it.
 */
function ensureFixturesImported(now: number): void {
  // Plans only: the discovery read never touches the channel store, so a
  // channel seeded by a test or a user is not polluted by sample groups.
  // The explicit admin import (applyFixtureImport) brings the groups in.
  if (!hasImportedFixtures()) applyFixtureImport(now, { includeGroups: false });
}

/**
 * The demo discovery universe — the store is the single source of truth.
 * The first read imports the legacy demo-week fixtures (idempotent, stable
 * keys); every surface then reads the same store rows, so an admin edit or a
 * tombstone is honoured everywhere (directive §4).
 */
export function discoveryUniverse(now: number): DiscoveryPlan[] {
  ensureFixturesImported(now);
  return devListPublishedPublic().map((p) => devToDiscovery(p, now));
}

function devToDiscovery(p: DevPlan, now: number): DiscoveryPlan {
  return {
    id: p.id,
    title: p.title,
    summary: p.description,
    world: p.world,
    deliveryMode: p.deliveryMode,
    priceModel: p.priceModel,
    capacity: p.capacity,
    seatsTaken: p.seatsTaken,
    startsAt: p.startsAt,
    endsAt: p.endsAt,
    venue: {
      venueName: p.location?.venueName ?? null,
      addressBand: p.location?.addressBand ?? null,
      city: p.location?.city ?? null,
      lat: p.location?.lat ?? null,
      lng: p.location?.lng ?? null,
      // D06 — only the reveal instant travels; the exact address never does.
      addressRevealAt: p.location?.addressRevealAt ?? null,
    },
    live: false,
    // §4 — the «نمونه» label is provenance, independent of publish state:
    // only imported sample rows carry it; a real plan created by an admin or
    // user in dev mode is NOT a sample.
    demo: p.demo,
    source: p.source ?? "planchie-dev",
    checkedAt: new Date(Math.max(now, p.createdAt)).toISOString(),
    confidence: p.demo ? 0.3 : 0.4,
    // RG02 — carry the host's persisted artwork choice through the read-model.
    artChoice: p.artChoice
      ? p.artChoice.kind === "upload"
        ? { kind: "upload", id: null, key: p.artChoice.key }
        : { kind: p.artChoice.kind, id: p.artChoice.kind === "sticker" ? p.artChoice.id : null }
      : null,
    // D02/D07 — record kind + lifecycle/join metadata for the decision card.
    kind: "plan",
    occurrenceId: null,
    priceUnit: p.priceModel === "paid" ? "نفر" : null,
    status: p.status,
    joinPolicy: p.joinPolicy,
  };
}

export function collectDiscoveryPlans(filters: DiscoveryFilters, now: number): DiscoveryResult {
  const mode: DiscoveryResult["mode"] = isDevNoDbMode() ? "demo" : "live";

  let universe: DiscoveryPlan[];
  let dataWired = true;
  if (mode === "demo") {
    universe = discoveryUniverse(now);
  } else {
    // Live PG read-model: wired and CI-tested in a later phase (honest gap).
    universe = [];
    dataWired = false;
  }

  // `live` is derived from the server clock + schedule, never hardcoded
  // (TD-07: "زنده" is a function of real now, and an unknown end is not
  // treated as unlimited — see isLive in readmodel).
  universe = universe.map((p) => ({ ...p, live: isLive(p, now) }));

  // `when` is a hard filter inside filterAndRank, applied before the limit slice.
  const ranked = filterAndRank(universe, filters, now);
  let items = ranked;
  if (filters.lat !== undefined && filters.lng !== undefined) {
    items = withDistance(items, filters.lat, filters.lng);
  }
  // The header strip counts the whole filtered universe (ignoring `when`/`limit`)
  // so every bucket stays populated regardless of the caller's slice. SR05 —
  // the buckets are evaluated in the destination timezone.
  const tz = filters.tz;
  const countUniverse = filterAndRank(universe, { ...filters, when: undefined, limit: undefined }, now);
  const counts = {
    ...bucketCounts(countUniverse, now, tz),
    weekend: weekendCount(countUniverse, now, tz),
  };

  // D02 — filter-bound cursor: the next page exists only when the caller
  // asked for a limit and the filtered pool is larger than this page.
  const queryKey = discoveryQueryKey(filters);
  const limit = filters.limit && filters.limit > 0 ? filters.limit : 0;
  const fullCount = filterAndRank(universe, { ...filters, limit: undefined, cursor: undefined }, now).length;
  const offset = filters.cursor ? (decodeCursor(filters.cursor, queryKey) ?? 0) : 0;
  const nextCursor =
    limit > 0 && offset + items.length < fullCount ? encodeCursor(offset + items.length, queryKey) : null;

  return {
    mode,
    dataWired,
    asOf: new Date(now).toISOString(),
    counts,
    items,
    notice_fa: mode === "demo" ? "این داده‌ها نمونهٔ توسعه‌اند، نه تجربه‌های واقعی" : null,
    nextCursor,
    queryKey,
  };
}

/** "غافلگیرم کن" — same universe, same hard filters, rule-based pick. */
export function collectSurprise(filters: DiscoveryFilters, now: number): SurpriseResult {
  const universe = isDevNoDbMode() ? discoveryUniverse(now) : [];
  return surpriseMe(universe.map((p) => ({ ...p, live: isLive(p, now) })), filters, now);
}

/** Content operations snapshot (TD-11) — honest, read-only inspection surface. */
export interface DiscoveryContentSnapshot {
  asOf: string;
  mode: "demo" | "live";
  dataWired: boolean;
  total: number;
  liveCount: number;
  byWorld: Record<string, number>;
  byDelivery: Record<DiscoveryPlan["deliveryMode"], number>;
  byPrice: Record<DiscoveryPlan["priceModel"], number>;
  items: DiscoveryPlan[];
}

export function collectDiscoveryContentSnapshot(now: number): DiscoveryContentSnapshot {
  const universe = isDevNoDbMode() ? discoveryUniverse(now) : [];
  const items = universe.map((p) => ({ ...p, live: isLive(p, now) }));

  const byWorld: Record<string, number> = {};
  const byDelivery: Record<DiscoveryPlan["deliveryMode"], number> = {
    onsite: 0,
    online: 0,
    hybrid: 0,
  };
  const byPrice: Record<DiscoveryPlan["priceModel"], number> = { free: 0, paid: 0 };
  let liveCount = 0;

  for (const p of items) {
    const worldKey = p.world ?? "بدون جهان";
    byWorld[worldKey] = (byWorld[worldKey] ?? 0) + 1;
    byDelivery[p.deliveryMode] += 1;
    byPrice[p.priceModel] += 1;
    if (p.live) liveCount += 1;
  }

  return {
    asOf: new Date(now).toISOString(),
    mode: items.length > 0 ? "demo" : "live",
    dataWired: false, // PG read path still unwired — honest by construction.
    total: items.length,
    liveCount,
    byWorld,
    byDelivery,
    byPrice,
    items,
  };
}