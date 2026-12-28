/**
 * D04/D07 — discovery analytics events.
 *
 * Rules encoded here (directive §۵):
 *  - Allowed events: discovery_view, filter_applied, area_search,
 *    marker_selected, detail_opened, plan_stop_added, join_requested,
 *    booking_confirmed, map_failed.
 *  - NEVER record contact info, raw search text, precise location or
 *    private ids.
 *  - Success only from server confirmation; a retry is not counted twice.
 */

export const DISCOVERY_EVENTS = [
  "discovery_view",
  "filter_applied",
  "area_search",
  "marker_selected",
  "detail_opened",
  "plan_stop_added",
  "join_requested",
  "booking_confirmed",
  "map_failed",
] as const;

export type DiscoveryEventName = (typeof DISCOVERY_EVENTS)[number];

/** The only payload fields an event may carry — all non-identifying. */
export interface DiscoveryEventPayload {
  /** Coarse city id (never coordinates). */
  cityId?: string;
  /** Filter keys that changed (never their raw values). */
  filterKeys?: string[];
  /** Record kind (event / plan / venue). */
  kind?: string;
  /** Zoom bucket (e.g. "far" / "near"), never the exact zoom. */
  zoomBucket?: string;
  /** Result count bucket (e.g. "0" / "1-10" / "10+"). */
  countBucket?: string;
  /** Failure reason code (never a stack trace or URL). */
  reason?: string;
  /** Entry origin (a coarse route name, never a private id or URL with params). */
  origin?: string;
}

const ALLOWED_KEYS = new Set([
  "cityId",
  "filterKeys",
  "kind",
  "zoomBucket",
  "countBucket",
  "reason",
  "origin",
]);

/** Keys that must never appear in an analytics payload. */
const FORBIDDEN_KEYS = new Set([
  "q",
  "query",
  "search",
  "phone",
  "email",
  "lat",
  "lng",
  "latLng",
  "location",
  "address",
  "userId",
  "planId",
  "privateId",
  "token",
]);

export interface DiscoveryEvent {
  name: DiscoveryEventName;
  payload: DiscoveryEventPayload;
  /** Dedup key — a retry with the same key is not counted twice. */
  dedupKey?: string;
}

/**
 * D04/D07 — validate and sanitize an event before it is recorded. Returns
 * null when the event is not allowed or carries a forbidden field.
 */
export function sanitizeEvent(event: {
  name: string;
  payload?: DiscoveryEventPayload | Record<string, unknown>;
  dedupKey?: string;
}): DiscoveryEvent | null {
  if (!(DISCOVERY_EVENTS as readonly string[]).includes(event.name)) return null;
  const payload: DiscoveryEventPayload = {};
  for (const [k, v] of Object.entries(event.payload ?? {})) {
    if (FORBIDDEN_KEYS.has(k)) return null;
    if (!ALLOWED_KEYS.has(k)) continue;
    if (typeof v === "string") {
      (payload as Record<string, unknown>)[k] = v;
    } else if (Array.isArray(v) && v.every((x) => typeof x === "string")) {
      (payload as Record<string, unknown>)[k] = v;
    }
  }
  return {
    name: event.name as DiscoveryEventName,
    payload,
    dedupKey: event.dedupKey,
  };
}

/** D04/D07 — a tiny in-memory recorder with dedup (retry is not counted twice). */
export interface EventRecorder {
  record(event: DiscoveryEvent): boolean;
  list(): DiscoveryEvent[];
  reset(): void;
}

export function createEventRecorder(): EventRecorder {
  const seen = new Set<string>();
  const events: DiscoveryEvent[] = [];
  return {
    record(event) {
      if (event.dedupKey !== undefined) {
        if (seen.has(event.dedupKey)) return false;
        seen.add(event.dedupKey);
      }
      events.push(event);
      return true;
    },
    list() {
      return [...events];
    },
    reset() {
      seen.clear();
      events.length = 0;
    },
  };
}

/** D04/D07 — success events are recorded only from server confirmation. */
export function isSuccessEvent(name: DiscoveryEventName): boolean {
  return name === "plan_stop_added" || name === "join_requested" || name === "booking_confirmed";
}

/** D04/D07 — record a success event only when the server confirmed it. */
export function recordConfirmedSuccess(
  recorder: EventRecorder,
  name: DiscoveryEventName,
  serverConfirmed: boolean,
  payload: DiscoveryEventPayload,
  dedupKey?: string,
): boolean {
  if (!isSuccessEvent(name)) return false;
  if (!serverConfirmed) return false;
  const event = sanitizeEvent({ name, payload, dedupKey });
  if (event === null) return false;
  return recorder.record(event);
}
