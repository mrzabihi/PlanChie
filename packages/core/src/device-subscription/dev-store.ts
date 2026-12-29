/**
 * In-memory DeviceSubscription store for LOCAL DEVELOPMENT (no DB).
 *
 * Mirrors the notification/plan dev-stores: active only when `isDevNoDbMode()`.
 * Production uses the real `device_subscription` table, whose
 * `device_subscription_endpoint_uq` unique index is the authoritative backstop.
 * This store reproduces the same invariant — one row per endpoint, re-subscribing
 * the same browser re-attaches it to the current user — so the flow is testable
 * locally.
 */
import type { DevicePlatform } from "@planchie/db";
import { isDevNoDbMode } from "../dev-mode";

export interface DevDeviceSubscription {
  id: string;
  userId: string | null;
  endpoint: string;
  p256dh: string;
  auth: string;
  platform: DevicePlatform | null;
  userAgent: string | null;
  expiresAt: number | null;
  createdAt: number;
  lastUsedAt: number;
}

interface DevDeviceSubscriptionStore {
  subscriptions: Map<string, DevDeviceSubscription>; // keyed by endpoint
}

const g = globalThis as unknown as {
  __planchieDevDeviceSubscriptions?: DevDeviceSubscriptionStore;
};

function store(): DevDeviceSubscriptionStore {
  if (!g.__planchieDevDeviceSubscriptions) {
    g.__planchieDevDeviceSubscriptions = { subscriptions: new Map() };
  }
  return g.__planchieDevDeviceSubscriptions;
}

export function devDeviceSubscriptionsEnabled(): boolean {
  return isDevNoDbMode();
}

export function devResetDeviceSubscriptions(): void {
  store().subscriptions.clear();
}

/**
 * Upsert by endpoint (the unique index). Re-subscribing the same browser
 * updates its keys and re-attaches it to the current user; `createdAt` is
 * preserved so the original registration time is not lost.
 */
export function devUpsertDeviceSubscription(
  sub: DevDeviceSubscription,
): { subscription: DevDeviceSubscription; created: boolean } {
  const s = store();
  const existing = s.subscriptions.get(sub.endpoint);
  if (existing) {
    const merged: DevDeviceSubscription = {
      ...existing,
      userId: sub.userId,
      p256dh: sub.p256dh,
      auth: sub.auth,
      platform: sub.platform,
      userAgent: sub.userAgent,
      expiresAt: sub.expiresAt,
      lastUsedAt: sub.lastUsedAt,
    };
    s.subscriptions.set(sub.endpoint, merged);
    return { subscription: merged, created: false };
  }
  s.subscriptions.set(sub.endpoint, sub);
  return { subscription: sub, created: true };
}

export function devListDeviceSubscriptions(userId: string): DevDeviceSubscription[] {
  return [...store().subscriptions.values()]
    .filter((s) => s.userId === userId)
    .sort((a, b) => b.lastUsedAt - a.lastUsedAt);
}

export function devGetDeviceSubscriptionByEndpoint(
  endpoint: string,
): DevDeviceSubscription | null {
  return store().subscriptions.get(endpoint) ?? null;
}

/** Remove one subscription, owner-scoped. Returns true when a row was removed. */
export function devDeleteDeviceSubscription(userId: string, endpoint: string): boolean {
  const s = store();
  const existing = s.subscriptions.get(endpoint);
  if (!existing || existing.userId !== userId) return false;
  s.subscriptions.delete(endpoint);
  return true;
}
