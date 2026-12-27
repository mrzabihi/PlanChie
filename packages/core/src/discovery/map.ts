/**
 * D05 — map density, clustering and display keys.
 *
 * Pure, deterministic, no DOM and no map SDK. The web layer feeds the
 * discovery read-model in and renders the returned markers/clusters; the
 * same functions are what the tests pin.
 *
 * Rules encoded here (directive §۴ D05):
 *  - A cluster's number is the count of UNIQUE displayable records of the
 *    same kind in the whole relevant area — independent of list pagination.
 *  - An auxiliary place (cafe/food/sweet) is never counted inside event
 *    counts: clusters are per-kind, never mixed.
 *  - Multiple sessions at one place collapse to ONE card with a session
 *    selector (displayKey = kind + id + place).
 *  - One event with multiple locations yields one display record per place;
 *    the count is labelled «گزینه در این محدوده».
 *  - Coincident records reach the same-point list at the last zoom level.
 */

import type { DiscoveryKind, DiscoveryPlan } from "./types";

export interface MapPoint {
  lat: number;
  lng: number;
}

/** [west, south, east, north] — the directive's bbox order. */
export type Bbox = [number, number, number, number];

export interface MapSession {
  occurrenceId: string | null;
  startsAt: string | null;
  endsAt: string | null;
  priceModel: "free" | "paid";
  priceKnown: boolean;
}

/** One displayable record on the map (a card, not a raw row). */
export interface MapRecord {
  /** kind + id + place — stable across requests. */
  displayKey: string;
  kind: DiscoveryKind;
  id: string;
  lat: number;
  lng: number;
  title: string;
  /** All sessions at this place for this record (selector). */
  sessions: MapSession[];
  /** True when more than one session shares this place. */
  hasSessionSelector: boolean;
}

export interface MapMarker {
  /** displayKey of the record (or the cluster id when clustered). */
  id: string;
  kind: DiscoveryKind;
  lat: number;
  lng: number;
  /** 1 for a single record; >1 for coincident records at the last zoom. */
  count: number;
  label: string;
  /** displayKeys represented by this marker. */
  keys: string[];
}

export interface MapCluster {
  id: string;
  kind: DiscoveryKind;
  count: number;
  center: MapPoint;
  bounds: Bbox;
  /** displayKeys inside the cluster (for expansion). */
  keys: string[];
}

export interface MapModel {
  markers: MapMarker[];
  clusters: MapCluster[];
  /** Coincident records at the last zoom level (same-point list). */
  samePoint: MapRecord[];
  /** Total unique displayable records (all kinds). */
  total: number;
  /** Per-kind totals — the cluster numbers must sum to these. */
  byKind: Record<DiscoveryKind, number>;
}

/** Zoom at/above which records are drawn individually (no clustering). */
export const CLUSTER_MAX_ZOOM = 13;
/** Zoom at/above which coincident records open the same-point list. */
export const SAME_POINT_ZOOM = 17;

/** Round a coordinate to ~1 m so two records at the same place share a key. */
function placeKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/**
 * D05 — the display key: kind + id + place. Two sessions of the same plan at
 * the same place share a key (one card, session selector); the same event at
 * two places yields two keys (two options in the area).
 */
export function displayKey(plan: DiscoveryPlan): string {
  const kind = plan.kind ?? "plan";
  const place = placeKey(plan.venue.lat ?? 0, plan.venue.lng ?? 0);
  return `${kind}:${plan.id}:${place}`;
}

/** True when the plan carries usable coordinates. */
export function hasCoords(plan: DiscoveryPlan): boolean {
  return (
    typeof plan.venue.lat === "number" &&
    Number.isFinite(plan.venue.lat) &&
    typeof plan.venue.lng === "number" &&
    Number.isFinite(plan.venue.lng)
  );
}

/** True when a point lies inside the half-open bbox [w, s, e, n]. */
export function inBbox(lat: number, lng: number, bbox: Bbox): boolean {
  const [w, s, e, n] = bbox;
  return lng >= w && lng <= e && lat >= s && lat <= n;
}

/**
 * D05 — collapse raw discovery rows into displayable map records.
 *
 * Rows without coordinates are dropped (they belong to the online section,
 * never to the map). Rows sharing a displayKey merge their sessions.
 */
export function toMapRecords(plans: DiscoveryPlan[]): MapRecord[] {
  const byKey = new Map<string, MapRecord>();
  for (const p of plans) {
    if (!hasCoords(p)) continue;
    const key = displayKey(p);
    const lat = p.venue.lat as number;
    const lng = p.venue.lng as number;
    const session: MapSession = {
      occurrenceId: p.occurrenceId ?? null,
      startsAt: p.startsAt,
      endsAt: p.endsAt,
      priceModel: p.priceModel,
      priceKnown: p.priceKnown !== false,
    };
    const existing = byKey.get(key);
    if (existing) {
      existing.sessions.push(session);
      existing.hasSessionSelector = existing.sessions.length > 1;
    } else {
      byKey.set(key, {
        displayKey: key,
        kind: p.kind ?? "plan",
        id: p.id,
        lat,
        lng,
        title: p.title,
        sessions: [session],
        hasSessionSelector: false,
      });
    }
  }
  return [...byKey.values()];
}

/** Grid cell size in degrees for a zoom level (Web-Mercator-ish, good enough). */
function cellSize(zoom: number): number {
  // zoom 0 → 360°, each level halves it.
  return 360 / Math.pow(2, zoom + 1);
}

/**
 * D05 — build the map model for a zoom level.
 *
 * Below CLUSTER_MAX_ZOOM records are grouped into grid clusters per kind
 * (never mixing kinds, so an auxiliary place is never counted inside an
 * event count). At/above CLUSTER_MAX_ZOOM each record is its own marker.
 * At SAME_POINT_ZOOM coincident records (same rounded point) are surfaced
 * in `samePoint` so the UI can show the same-point list.
 */
export function buildMapModel(plans: DiscoveryPlan[], zoom: number): MapModel {
  const records = toMapRecords(plans);
  const byKind: Record<DiscoveryKind, number> = { event: 0, plan: 0, venue: 0 };
  for (const r of records) byKind[r.kind] += 1;

  const markers: MapMarker[] = [];
  const clusters: MapCluster[] = [];
  const samePoint: MapRecord[] = [];

  if (zoom >= CLUSTER_MAX_ZOOM) {
    // Individual markers. Coincident records at the last zoom share a marker
    // with count > 1 and are listed in samePoint.
    const byPoint = new Map<string, MapRecord[]>();
    for (const r of records) {
      const pk = `${r.kind}:${placeKey(r.lat, r.lng)}`;
      const list = byPoint.get(pk);
      if (list) list.push(r);
      else byPoint.set(pk, [r]);
    }
    for (const list of byPoint.values()) {
      const first = list[0]!;
      markers.push({
        id: list.length === 1 ? first.displayKey : `same:${first.kind}:${placeKey(first.lat, first.lng)}`,
        kind: first.kind,
        lat: first.lat,
        lng: first.lng,
        count: list.length,
        label: list.length === 1 ? first.title : `${list.length} گزینه در این محدوده`,
        keys: list.map((r) => r.displayKey),
      });
      if (zoom >= SAME_POINT_ZOOM && list.length > 1) {
        samePoint.push(...list);
      }
    }
    return { markers, clusters, samePoint, total: records.length, byKind };
  }

  // Clustered: grid per kind.
  const size = cellSize(zoom);
  const cells = new Map<string, MapRecord[]>();
  for (const r of records) {
    const gx = Math.floor(r.lng / size);
    const gy = Math.floor(r.lat / size);
    const ck = `${r.kind}:${gx}:${gy}`;
    const list = cells.get(ck);
    if (list) list.push(r);
    else cells.set(ck, [r]);
  }
  for (const [ck, list] of cells) {
    const first = list[0]!;
    if (list.length === 1) {
      markers.push({
        id: first.displayKey,
        kind: first.kind,
        lat: first.lat,
        lng: first.lng,
        count: 1,
        label: first.title,
        keys: [first.displayKey],
      });
      continue;
    }
    let w = Infinity;
    let s = Infinity;
    let e = -Infinity;
    let n = -Infinity;
    let latSum = 0;
    let lngSum = 0;
    for (const r of list) {
      w = Math.min(w, r.lng);
      e = Math.max(e, r.lng);
      s = Math.min(s, r.lat);
      n = Math.max(n, r.lat);
      latSum += r.lat;
      lngSum += r.lng;
    }
    clusters.push({
      id: `cluster:${ck}`,
      kind: first.kind,
      count: list.length,
      center: { lat: latSum / list.length, lng: lngSum / list.length },
      bounds: [w, s, e, n],
      keys: list.map((r) => r.displayKey),
    });
  }

  return { markers, clusters, samePoint, total: records.length, byKind };
}

/**
 * D05 — the label for a cluster count. A cluster of one kind is a plain
 * count; a mixed-kind area is never summed (the caller must split by kind).
 */
export function clusterLabel(cluster: MapCluster): string {
  return `${cluster.count} گزینه در این محدوده`;
}

/**
 * D05 — after a manual pan the UI offers «جست‌وجو در این محدوده». Until the
 * user confirms, the previous result stays with the previous-bounds label.
 * This helper decides whether the offer should appear.
 */
export function shouldOfferAreaSearch(
  currentBounds: Bbox | null,
  confirmedBounds: Bbox | null,
): boolean {
  if (currentBounds === null) return false;
  if (confirmedBounds === null) return true;
  const eps = 1e-6;
  for (let i = 0; i < 4; i += 1) {
    if (Math.abs(currentBounds[i]! - confirmedBounds[i]!) > eps) return true;
  }
  return false;
}

/** D05 — changing city clears the old bounds (never carry a stale bbox). */
export function boundsAfterCityChange(
  nextCity: string | null,
  prevCity: string | null,
  bounds: Bbox | null,
): Bbox | null {
  if (nextCity !== prevCity) return null;
  return bounds;
}
