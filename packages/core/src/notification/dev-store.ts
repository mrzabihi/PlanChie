/**
 * In-memory Notification store for LOCAL DEVELOPMENT (no DB).
 *
 * Mirrors the plan/auth/check-in dev-stores: active only when
 * `isDevNoDbMode()`. Production uses the real `notification` /
 * `notification_delivery` / `notification_preference` tables, whose unique
 * indexes are the authoritative de-dup backstop. This store reproduces the
 * same invariants (one notification per user+dedupeKey, one delivery per
 * notification+channel) so idempotency is testable locally.
 */
import { isDevNoDbMode } from "../dev-mode";

export type NotificationKind =
  | "plan_invite"
  | "plan_reminder"
  | "plan_started"
  | "plan_ended"
  | "plan_cancelled"
  | "membership_approved"
  | "membership_rejected"
  | "ticket_issued"
  | "group_broadcast"
  | "review_result"
  | "marketing"
  | "system";

export type NotificationChannel = "in_app" | "push" | "email" | "sms";
export type DeliveryStatus = "pending" | "sent" | "failed" | "skipped";

export interface DevNotification {
  id: string;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string | null;
  payload: Record<string, unknown>;
  dedupeKey: string;
  readAt: number | null;
  createdAt: number;
}

export interface DevDelivery {
  id: string;
  notificationId: string;
  channel: NotificationChannel;
  status: DeliveryStatus;
  attempts: number;
  lastError: string | null;
  sentAt: number | null;
}

export interface DevPreference {
  userId: string;
  pushEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  /** ST03: separate category toggles. */
  inviteEnabled: boolean;
  scheduleChangeEnabled: boolean;
  marketingEnabled: boolean;
  /** ST03: quiet hours (Asia/Tehran local time, "HH:MM"). */
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

interface DevNotificationStore {
  notifications: Map<string, DevNotification>; // keyed by id
  byUserDedupe: Map<string, string>; // `${userId}:${dedupeKey}` -> id
  deliveries: Map<string, DevDelivery>; // keyed by `${notificationId}:${channel}`
  preferences: Map<string, DevPreference>; // keyed by userId
}

const g = globalThis as unknown as { __planchieDevNotificationStore?: DevNotificationStore };

function store(): DevNotificationStore {
  if (!g.__planchieDevNotificationStore) {
    g.__planchieDevNotificationStore = {
      notifications: new Map(),
      byUserDedupe: new Map(),
      deliveries: new Map(),
      preferences: new Map(),
    };
  }
  return g.__planchieDevNotificationStore;
}

export function devNotificationsEnabled(): boolean {
  return isDevNoDbMode();
}

export function devResetNotifications(): void {
  const s = store();
  s.notifications.clear();
  s.byUserDedupe.clear();
  s.deliveries.clear();
  s.preferences.clear();
}

export function devInsertNotification(n: DevNotification): DevNotification | null {
  const s = store();
  const key = `${n.userId}:${n.dedupeKey}`;
  if (s.byUserDedupe.has(key)) return null; // idempotent — already exists
  s.notifications.set(n.id, n);
  s.byUserDedupe.set(key, n.id);
  return n;
}

export function devListNotifications(userId: string): DevNotification[] {
  return [...store().notifications.values()]
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function devGetNotification(id: string): DevNotification | null {
  return store().notifications.get(id) ?? null;
}

export function devMarkRead(id: string, userId: string): DevNotification | null {
  const n = store().notifications.get(id);
  if (!n || n.userId !== userId) return null;
  if (n.readAt === null) n.readAt = Date.now();
  return n;
}

export function devMarkAllRead(userId: string): number {
  let count = 0;
  for (const n of store().notifications.values()) {
    if (n.userId === userId && n.readAt === null) {
      n.readAt = Date.now();
      count++;
    }
  }
  return count;
}

export function devUnreadCount(userId: string): number {
  let count = 0;
  for (const n of store().notifications.values()) {
    if (n.userId === userId && n.readAt === null) count++;
  }
  return count;
}

/**
 * Insert a delivery row if absent; an existing row is returned UNCHANGED.
 * ST03 — a duplicate `createNotification` (same dedupeKey, e.g. a re-run
 * scheduler tick) must never reset a delivery the worker already sent/failed/
 * skipped back to `pending`, or the message would be sent twice.
 */
export function devUpsertDelivery(d: DevDelivery): DevDelivery {
  const s = store();
  const key = `${d.notificationId}:${d.channel}`;
  const existing = s.deliveries.get(key);
  if (existing) return existing;
  s.deliveries.set(key, d);
  return d;
}

export function devListDeliveries(notificationId: string): DevDelivery[] {
  return [...store().deliveries.values()].filter((d) => d.notificationId === notificationId);
}

/** All delivery rows still waiting to be sent (the worker's queue). */
export function devListPendingDeliveries(limit = 50): DevDelivery[] {
  return [...store().deliveries.values()]
    .filter((d) => d.status === "pending")
    .slice(0, limit);
}

/** Update one delivery row in place (worker result). Returns null if unknown. */
export function devUpdateDelivery(
  notificationId: string,
  channel: NotificationChannel,
  patch: Partial<Pick<DevDelivery, "status" | "attempts" | "lastError" | "sentAt">>,
): DevDelivery | null {
  const d = store().deliveries.get(`${notificationId}:${channel}`);
  if (!d) return null;
  Object.assign(d, patch);
  return d;
}

export function devGetPreference(userId: string): DevPreference {
  return (
    store().preferences.get(userId) ?? {
      userId,
      pushEnabled: true,
      emailEnabled: false,
      smsEnabled: false,
      inviteEnabled: true,
      scheduleChangeEnabled: true,
      marketingEnabled: false,
      quietHoursEnabled: false,
      quietHoursStart: "22:00",
      quietHoursEnd: "08:00",
    }
  );
}

export function devSetPreference(p: DevPreference): DevPreference {
  store().preferences.set(p.userId, p);
  return p;
}
