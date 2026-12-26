/**
 * DeviceSubscription use-cases (CIMO phase 6 — Web Push subscriptions).
 *
 * Design rules enforced here:
 *  1. **Owner-scoped** — a caller can only list/remove their own subscriptions;
 *     a foreign endpoint is a silent miss (no existence leak).
 *  2. **One row per endpoint** — the `device_subscription_endpoint_uq` unique
 *     index is the backstop; re-subscribing the same browser re-attaches it to
 *     the current user instead of creating a duplicate.
 *  3. **Validated** — an endpoint must be https and carry both keys
 *     (`isValidSubscription`), so a malformed browser payload never reaches the
 *     push service.
 *  4. **No secrets** — p256dh/auth are stored but never returned to the client
 *     or logged.
 */
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db, deviceSubscription as deviceSubscriptionTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { isDevNoDbMode } from "../dev-mode";
import { isValidSubscription } from "./device-subscription.domain";
import {
  devDeleteDeviceSubscription,
  devListDeviceSubscriptions,
  devUpsertDeviceSubscription,
  type DevDeviceSubscription,
} from "./dev-store";

/** Postgres uuid guard — a non-uuid id would raise 22P02 instead of a clean miss. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

const PLATFORMS = ["web", "android", "ios"] as const;

export const registerDeviceSubscriptionInput = z.object({
  endpoint: z.string().trim().min(1).max(2000),
  p256dh: z.string().trim().min(1).max(500),
  auth: z.string().trim().min(1).max(500),
  platform: z.enum(PLATFORMS).optional(),
  userAgent: z.string().trim().max(500).optional(),
  /** Push-service expiry, ISO string or epoch ms. Optional. */
  expiresAt: z.union([z.string().datetime(), z.number().int()]).optional(),
});

export type RegisterDeviceSubscriptionInput = z.input<
  typeof registerDeviceSubscriptionInput
>;

export interface DeviceSubscriptionView {
  id: string;
  endpoint: string;
  platform: string | null;
  expiresAt: string | null;
  createdAt: string;
  lastUsedAt: string;
}

function toView(s: DevDeviceSubscription): DeviceSubscriptionView {
  return {
    id: s.id,
    endpoint: s.endpoint,
    platform: s.platform,
    expiresAt: s.expiresAt === null ? null : new Date(s.expiresAt).toISOString(),
    createdAt: new Date(s.createdAt).toISOString(),
    lastUsedAt: new Date(s.lastUsedAt).toISOString(),
  };
}

function newId(): string {
  return `devsub_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
}

function parseExpiry(raw: string | number | undefined): Date | null {
  if (raw === undefined) return null;
  const d = typeof raw === "number" ? new Date(raw) : new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Register (or refresh) a Web Push subscription for the signed-in user.
 * Idempotent on the endpoint: the same browser re-subscribing updates its keys
 * and re-attaches it to the current user.
 */
export async function registerDeviceSubscription(
  userId: string,
  input: RegisterDeviceSubscriptionInput,
): Promise<{ subscription: DeviceSubscriptionView; created: boolean }> {
  if (!userId) throw Errors.forbidden();
  const parsed = registerDeviceSubscriptionInput.parse(input);
  if (!isValidSubscription(parsed)) {
    throw Errors.invalid("اشتراک اعلان معتبر نیست");
  }
  const expiresAt = parseExpiry(parsed.expiresAt);

  if (isDevNoDbMode()) {
    const now = Date.now();
    const { subscription, created } = devUpsertDeviceSubscription({
      id: newId(),
      userId,
      endpoint: parsed.endpoint,
      p256dh: parsed.p256dh,
      auth: parsed.auth,
      platform: parsed.platform ?? null,
      userAgent: parsed.userAgent ?? null,
      expiresAt: expiresAt === null ? null : expiresAt.getTime(),
      createdAt: now,
      lastUsedAt: now,
    });
    return { subscription: toView(subscription), created };
  }

  if (!isUuid(userId)) throw Errors.forbidden();
  const now = new Date();
  const existing = await db
    .select({ id: deviceSubscriptionTable.id })
    .from(deviceSubscriptionTable)
    .where(eq(deviceSubscriptionTable.endpoint, parsed.endpoint))
    .limit(1);
  const [row] = await db
    .insert(deviceSubscriptionTable)
    .values({
      userId,
      endpoint: parsed.endpoint,
      p256dh: parsed.p256dh,
      auth: parsed.auth,
      platform: parsed.platform ?? null,
      userAgent: parsed.userAgent ?? null,
      expiresAt,
      lastUsedAt: now,
    })
    .onConflictDoUpdate({
      target: deviceSubscriptionTable.endpoint,
      set: {
        userId,
        p256dh: parsed.p256dh,
        auth: parsed.auth,
        platform: parsed.platform ?? null,
        userAgent: parsed.userAgent ?? null,
        expiresAt,
        lastUsedAt: now,
      },
    })
    .returning();
  if (!row) throw Errors.internal();
  return {
    subscription: {
      id: row.id,
      endpoint: row.endpoint,
      platform: row.platform,
      expiresAt: row.expiresAt === null ? null : row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      lastUsedAt: row.lastUsedAt.toISOString(),
    },
    created: existing.length === 0,
  };
}

/** Remove one subscription by endpoint. Owner-scoped; a foreign endpoint is a no-op. */
export async function unregisterDeviceSubscription(
  userId: string,
  endpoint: string,
): Promise<{ removed: boolean }> {
  if (!userId) throw Errors.forbidden();
  const trimmed = endpoint.trim();
  if (!trimmed) throw Errors.invalid("نشانی اشتراک معتبر نیست");

  if (isDevNoDbMode()) {
    return { removed: devDeleteDeviceSubscription(userId, trimmed) };
  }
  if (!isUuid(userId)) return { removed: false };
  const deleted = await db
    .delete(deviceSubscriptionTable)
    .where(
      and(
        eq(deviceSubscriptionTable.userId, userId),
        eq(deviceSubscriptionTable.endpoint, trimmed),
      ),
    )
    .returning({ id: deviceSubscriptionTable.id });
  return { removed: deleted.length > 0 };
}

/** The caller's live (non-expired) subscriptions, newest first. Owner-scoped. */
export async function listMyDeviceSubscriptions(
  userId: string,
): Promise<DeviceSubscriptionView[]> {
  if (!userId) throw Errors.forbidden();
  const now = Date.now();
  if (isDevNoDbMode()) {
    return devListDeviceSubscriptions(userId)
      .filter((s) => s.expiresAt === null || s.expiresAt > now)
      .map(toView);
  }
  if (!isUuid(userId)) return [];
  const rows = await db
    .select()
    .from(deviceSubscriptionTable)
    .where(
      and(
        eq(deviceSubscriptionTable.userId, userId),
        or(
          isNull(deviceSubscriptionTable.expiresAt),
          gt(deviceSubscriptionTable.expiresAt, new Date(now)),
        ),
      ),
    )
    .orderBy(desc(deviceSubscriptionTable.lastUsedAt));
  return rows.map((row) => ({
    id: row.id,
    endpoint: row.endpoint,
    platform: row.platform,
    expiresAt: row.expiresAt === null ? null : row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    lastUsedAt: row.lastUsedAt.toISOString(),
  }));
}
