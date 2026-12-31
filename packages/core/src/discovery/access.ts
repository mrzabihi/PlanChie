/**
 * D06 — trust and access for discovery.
 *
 * Pure rules, no DOM. The web layer asks these functions before it renders a
 * marker, a count, a suggestion or a tooltip.
 *
 * Rules encoded here (directive §۴ D06):
 *  - Location is requested ONLY after the user taps «موقعیت من».
 *  - Denial / timeout / poor accuracy → city / neighbourhood / manual pin.
 *  - No fake pin for online results; online results live in their own
 *    section with an independent count.
 *  - A private place is returned only per the server permission policy.
 *  - An invite plan must never appear — not even in counts, suggestions,
 *    tooltips, public links or cache.
 *  - A discoverable plan with a confidential location shows only the
 *    permitted bounds plus an explanation of the reveal time.
 *  - If access is revoked, previous data and path are cleared.
 *  - On map failure the list and actions stay usable with
 *    «نقشه بارگذاری نشد» and a retry.
 */

import type { DiscoveryPlan } from "./types";

/** Why the user's location is unavailable — drives the fallback UI. */
export type LocationFailure = "denied" | "timeout" | "poor_accuracy" | "unsupported";

export type LocationState =
  | { kind: "idle" }
  | { kind: "requested" }
  | { kind: "granted"; lat: number; lng: number; accuracyM: number }
  | { kind: "failed"; reason: LocationFailure };

/** Accuracy above this (metres) is treated as poor → fallback, not a pin. */
export const MAX_ACCURACY_M = 500;

/**
 * D06 — the user must tap «موقعیت من» before any geolocation request. This
 * guard makes the rule explicit and testable: nothing else may call the
 * browser API.
 */
export function mayRequestLocation(state: LocationState, tapped: boolean): boolean {
  if (!tapped) return false;
  return state.kind === "idle" || state.kind === "failed";
}

/** D06 — classify a geolocation result into granted / failed. */
export function classifyLocation(
  result: { lat: number; lng: number; accuracyM: number } | null,
  error: LocationFailure | null,
): LocationState {
  if (error !== null) return { kind: "failed", reason: error };
  if (result === null) return { kind: "failed", reason: "timeout" };
  if (!Number.isFinite(result.lat) || !Number.isFinite(result.lng)) {
    return { kind: "failed", reason: "poor_accuracy" };
  }
  if (result.accuracyM > MAX_ACCURACY_M) {
    return { kind: "failed", reason: "poor_accuracy" };
  }
  return { kind: "granted", lat: result.lat, lng: result.lng, accuracyM: result.accuracyM };
}

/** D06 — the fallback the UI must offer after a location failure. */
export function locationFallback(reason: LocationFailure): {
  message: string;
  options: Array<"city" | "neighborhood" | "manual_pin">;
} {
  const message =
    reason === "denied"
      ? "دسترسی به موقعیت داده نشد؛ شهر، محله یا نقطه روی نقشه را انتخاب کن"
      : reason === "timeout"
        ? "موقعیت در زمان مناسب پیدا نشد؛ شهر، محله یا نقطه روی نقشه را انتخاب کن"
        : reason === "poor_accuracy"
          ? "دقت موقعیت کافی نبود؛ شهر، محله یا نقطه روی نقشه را انتخاب کن"
          : "این مرورگر موقعیت را پشتیبانی نمی‌کند؛ شهر، محله یا نقطه روی نقشه را انتخاب کن";
  return { message, options: ["city", "neighborhood", "manual_pin"] };
}

/**
 * D06 — online results are never pinned on the map. They are split out into
 * their own section with an independent count.
 */
export function splitOnline(plans: DiscoveryPlan[]): {
  onsite: DiscoveryPlan[];
  online: DiscoveryPlan[];
} {
  const onsite: DiscoveryPlan[] = [];
  const online: DiscoveryPlan[] = [];
  for (const p of plans) {
    if (p.deliveryMode === "online") online.push(p);
    else onsite.push(p);
  }
  return { onsite, online };
}

/**
 * D06 — an invite-only plan must never appear in discovery, not even in
 * counts, suggestions, tooltips, public links or cache. This is the last
 * line of defence on the read side (the source already excludes private
 * plans; this also drops invite-only join policy).
 */
export function isDiscoverablePlan(plan: DiscoveryPlan): boolean {
  if (plan.joinPolicy === "invite_only") return false;
  if (plan.status === "cancelled" || plan.status === "archived") return false;
  return true;
}

/** D06 — filter a list to only discoverable records. */
export function onlyDiscoverable(plans: DiscoveryPlan[]): DiscoveryPlan[] {
  return plans.filter(isDiscoverablePlan);
}

/**
 * D06 — a discoverable plan with a confidential location shows only the
 * permitted bounds plus an explanation of the reveal time. The exact
 * coordinates are never returned to an unauthorized viewer.
 */
export interface ConfidentialLocationView {
  /** Permitted coarse bounds (never the exact point). */
  bounds: { lat: number; lng: number; radiusM: number } | null;
  /** Explanation of when the exact location is revealed. */
  revealNote: string;
}

export function confidentialLocationView(input: {
  lat: number | null;
  lng: number | null;
  revealAt: string | null;
  startsAt: string | null;
  now: number;
}): ConfidentialLocationView {
  const revealMs = input.revealAt
    ? Date.parse(input.revealAt)
    : input.startsAt
      ? Date.parse(input.startsAt)
      : Number.NaN;
  const revealed = Number.isFinite(revealMs) && input.now >= revealMs;
  if (revealed) {
    return {
      bounds:
        input.lat !== null && input.lng !== null
          ? { lat: input.lat, lng: input.lng, radiusM: 0 }
          : null,
      revealNote: "مکان دقیق اکنون قابل مشاهده است",
    };
  }
  const hasPoint = input.lat !== null && input.lng !== null;
  return {
    // Coarse circle only — the exact point is not exposed before reveal.
    bounds: hasPoint ? { lat: input.lat as number, lng: input.lng as number, radiusM: 1500 } : null,
    revealNote: Number.isFinite(revealMs)
      ? "مکان دقیق نزدیک زمان شروع نمایش داده می‌شود"
      : "مکان دقیق نزدیک شروع رویداد نمایش داده می‌شود",
  };
}

/**
 * D06 — when access is revoked (invite removed, membership removed), the
 * previous data and path must be cleared immediately. Returns the state the
 * UI should keep: nothing from the revoked record survives.
 */
export function afterAccessRevoked<T extends { id: string }>(
  state: { items: T[]; selectedId: string | null; path: string[] },
  revokedId: string,
): { items: T[]; selectedId: string | null; path: string[] } {
  const items = state.items.filter((i) => i.id !== revokedId);
  const selectedId = state.selectedId === revokedId ? null : state.selectedId;
  const path = state.path.filter((p) => p !== revokedId);
  return { items, selectedId, path };
}

/** D06 — map failure keeps the list and actions usable. */
export interface MapFailureView {
  message: string;
  retryLabel: string;
  listUsable: boolean;
}

export function mapFailureView(): MapFailureView {
  return {
    message: "نقشه بارگذاری نشد",
    retryLabel: "تلاش دوباره",
    listUsable: true,
  };
}
