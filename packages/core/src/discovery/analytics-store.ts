import {
  createEventRecorder,
  isSuccessEvent,
  recordConfirmedSuccess,
  sanitizeEvent,
  type DiscoveryEvent,
  type DiscoveryEventName,
  type DiscoveryEventPayload,
  type EventRecorder,
} from "./analytics";

/**
 * D04/D07 — discovery analytics sink (test-only, in-memory, deletable).
 *
 * The directive requires the nine discovery events to be aligned with the
 * existing system without storing contact info, raw query text, precise
 * location or private ids. This store is the single sink: every write goes
 * through `sanitizeEvent` (allowlist + forbidden-key rejection) and success
 * events go through `recordConfirmedSuccess` (server confirmation + dedup).
 *
 * It lives on `globalThis` so Next.js dev HMR and route handlers share one
 * instance, and it is reset by `devResetDiscoveryEvents()` in tests. No DB
 * table is created — the data is test-only and deletable.
 */
interface DiscoveryAnalyticsStore {
  recorder: EventRecorder;
}

const globalForDiscoveryAnalytics = globalThis as unknown as {
  __planchieDiscoveryAnalyticsStore?: DiscoveryAnalyticsStore;
};

function store(): DiscoveryAnalyticsStore {
  if (!globalForDiscoveryAnalytics.__planchieDiscoveryAnalyticsStore) {
    globalForDiscoveryAnalytics.__planchieDiscoveryAnalyticsStore = {
      recorder: createEventRecorder(),
    };
  }
  return globalForDiscoveryAnalytics.__planchieDiscoveryAnalyticsStore;
}

/**
 * Record a non-success discovery event (view, filter, area search, marker,
 * detail, map failure). Success events are refused here — they may only be
 * recorded through `devRecordConfirmedDiscoverySuccess` after server
 * confirmation.
 */
export function devRecordDiscoveryEvent(input: {
  name: string;
  payload?: DiscoveryEventPayload | Record<string, unknown>;
  dedupKey?: string;
}): boolean {
  const event = sanitizeEvent(input);
  if (event === null) return false;
  if (isSuccessEvent(event.name)) return false;
  return store().recorder.record(event);
}

/**
 * A stable, non-reversible fingerprint for a dedup key. The raw key may carry
 * a plan/ticket id, and the directive forbids recording private ids — so the
 * stored key is a short hash, never the id itself.
 */
function fingerprint(key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Record a success event only when the server confirmed it (deduped). */
export function devRecordConfirmedDiscoverySuccess(
  name: DiscoveryEventName,
  serverConfirmed: boolean,
  payload: DiscoveryEventPayload,
  dedupKey?: string,
): boolean {
  const safeKey = dedupKey === undefined ? undefined : fingerprint(dedupKey);
  return recordConfirmedSuccess(store().recorder, name, serverConfirmed, payload, safeKey);
}

export function devListDiscoveryEvents(): DiscoveryEvent[] {
  return store().recorder.list();
}

export function devResetDiscoveryEvents(): void {
  store().recorder.reset();
}

export interface DiscoveryEventSummary {
  total: number;
  events: Array<{ name: string; count: number }>;
  byOrigin: Array<{ origin: string; count: number }>;
  byKind: Array<{ kind: string; count: number }>;
}

/** Aggregate the recorded events for the admin BI read (no raw payloads). */
export function devDiscoveryEventSummary(): DiscoveryEventSummary {
  const events = store().recorder.list();
  const byName = new Map<string, number>();
  const byOrigin = new Map<string, number>();
  const byKind = new Map<string, number>();
  for (const e of events) {
    byName.set(e.name, (byName.get(e.name) ?? 0) + 1);
    const origin = e.payload.origin ?? "unknown";
    byOrigin.set(origin, (byOrigin.get(origin) ?? 0) + 1);
    const kind = e.payload.kind ?? "unknown";
    byKind.set(kind, (byKind.get(kind) ?? 0) + 1);
  }
  const sorted = (m: Map<string, number>) =>
    [...m.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
  return {
    total: events.length,
    events: sorted(byName).map(({ key, count }) => ({ name: key, count })),
    byOrigin: sorted(byOrigin).map(({ key, count }) => ({ origin: key, count })),
    byKind: sorted(byKind).map(({ key, count }) => ({ kind: key, count })),
  };
}
