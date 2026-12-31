import type {
  DiscoveryEventName,
  DiscoveryEventPayload,
} from "@planchie/core/discovery/analytics";

/**
 * D04/D07 — client-side discovery analytics beacon.
 *
 * Sends only the allowlisted payload fields (origin, kind, cityId, filterKeys,
 * zoomBucket, countBucket, reason). Never sends raw query text, contact info,
 * precise coordinates or private ids — the server re-validates with
 * `sanitizeEvent` and rejects any forbidden key.
 *
 * Success events are NOT sent from here: they are recorded server-side from
 * the confirmed write routes so a retry cannot double-count.
 *
 * Fire-and-forget: analytics must never block or break discovery.
 */
const ENDPOINT = "/api/discovery/events";

const emitted = new Set<string>();

function post(body: unknown): void {
  if (typeof fetch !== "function") return;
  try {
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {
      /* analytics is best-effort; never surface a failure to the user */
    });
  } catch {
    /* ignore */
  }
}

/** Track a discovery event. `dedupKey` prevents a retry/re-render double count. */
export function trackDiscoveryEvent(
  name: DiscoveryEventName,
  payload: DiscoveryEventPayload = {},
  dedupKey?: string,
): void {
  if (dedupKey !== undefined) {
    if (emitted.has(dedupKey)) return;
    emitted.add(dedupKey);
  }
  post({ name, payload, dedupKey });
}

/** Track an event at most once per page session (StrictMode-safe). */
export function trackDiscoveryEventOnce(
  name: DiscoveryEventName,
  payload: DiscoveryEventPayload = {},
  key?: string,
): void {
  const dedupKey = key ?? `${name}:${payload.origin ?? "unknown"}`;
  trackDiscoveryEvent(name, payload, dedupKey);
}

/** Test-only: clear the in-memory dedup set. */
export function resetDiscoveryAnalyticsDedup(): void {
  emitted.clear();
}
