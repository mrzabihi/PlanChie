import type { NeshanEndpointSpec } from "./http";
import { latLngToNeshan, waypointsToNeshan, type LatLng } from "./coordinates";

/**
 * Routing services. Only `direction` is fully needed in Phase 1; the rest
 * (distance matrix, trip/TSP, isochrone, map matching) are typed request
 * builders used by later phases — response parsers for those are added when
 * their surface ships, not invented now.
 */

export type NeshanVehicle = "car" | "motorcycle";

export interface DirectionRequest {
  origin: LatLng;
  destination: LatLng;
  vehicle?: NeshanVehicle;
  /** Default true (owner decision) — the proxy passes this through. */
  alternative?: boolean;
  waypoints?: LatLng[];
  avoidTrafficZone?: boolean;
  avoidOddEvenZone?: boolean;
}

export function directionRequestSpec(req: DirectionRequest): NeshanEndpointSpec {
  const params: Record<string, string | number | boolean> = {
    type: req.vehicle ?? "car",
    origin: latLngToNeshan(req.origin.lat, req.origin.lng),
    destination: latLngToNeshan(req.destination.lat, req.destination.lng),
    alternative: req.alternative ?? true,
  };
  if (req.waypoints && req.waypoints.length > 0) {
    params.waypoints = waypointsToNeshan(req.waypoints);
  }
  if (req.avoidTrafficZone) params.avoidTrafficZone = true;
  if (req.avoidOddEvenZone) params.avoidOddEvenZone = true;
  return { path: "/v4/direction", params };
}

export interface DirectionRoute {
  encodedPolyline: string;
  distanceMeters: number;
  durationSeconds: number;
  durationText: string;
}

export interface DirectionResult {
  routes: DirectionRoute[];
}

/** Defensive parser for `routes[].overview_polyline.points` + summed legs. */
export function parseDirectionResponse(raw: unknown): DirectionResult {
  const routes: DirectionRoute[] = [];
  if (!raw || typeof raw !== "object") return { routes };
  const arr = (raw as { routes?: unknown }).routes;
  if (!Array.isArray(arr)) return { routes };

  for (const r of arr) {
    if (!r || typeof r !== "object") continue;
    const route = r as {
      overview_polyline?: { points?: unknown };
      legs?: unknown[];
    };
    const points =
      typeof route.overview_polyline?.points === "string"
        ? route.overview_polyline.points
        : "";
    let distanceMeters = 0;
    let durationSeconds = 0;
    let durationText = "";
    for (const leg of route.legs ?? []) {
      if (!leg || typeof leg !== "object") continue;
      const l = leg as {
        distance?: { value?: unknown };
        duration?: { value?: unknown; text?: unknown };
      };
      const d = Number(l.distance?.value);
      if (Number.isFinite(d)) distanceMeters += d;
      const t = Number(l.duration?.value);
      if (Number.isFinite(t)) durationSeconds += t;
      if (typeof l.duration?.text === "string") durationText = l.duration.text;
    }
    routes.push({ encodedPolyline: points, distanceMeters, durationSeconds, durationText });
  }
  return { routes };
}

export function distanceMatrixRequestSpec(
  origins: LatLng[],
  destinations: LatLng[],
  vehicle: NeshanVehicle = "car",
): NeshanEndpointSpec {
  return {
    path: "/v1/distance-matrix",
    params: {
      type: vehicle,
      origins: waypointsToNeshan(origins),
      destinations: waypointsToNeshan(destinations),
    },
  };
}

export function tripRequestSpec(
  waypoints: LatLng[],
  opts: { roundTrip?: boolean } = {},
): NeshanEndpointSpec {
  const params: Record<string, string | number | boolean> = {
    waypoints: waypointsToNeshan(waypoints),
  };
  if (opts.roundTrip) params.roundTrip = true;
  return { path: "/v3/trip", params };
}

export function isochroneRequestSpec(
  center: LatLng,
  opts: { timeMinutes?: number; distanceMeters?: number },
): NeshanEndpointSpec {
  const params: Record<string, string | number | boolean> = {
    latitude: center.lat,
    longitude: center.lng,
  };
  // Exactly one of time/distance (Neshan rejects both set together).
  if (opts.timeMinutes !== undefined) params.time = opts.timeMinutes;
  else if (opts.distanceMeters !== undefined) params.distance = opts.distanceMeters;
  return { path: "/v2/isochrone", params };
}

export function mapMatchingRequestSpec(points: LatLng[]): NeshanEndpointSpec {
  return { path: "/v3/map-matching", params: { path: waypointsToNeshan(points) } };
}
