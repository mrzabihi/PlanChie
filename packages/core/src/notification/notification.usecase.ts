/**
 * Notification use-cases (task #26).
 *
 * Design rules enforced here:
 *  1. **Idempotent** — every notification carries a `dedupeKey`; a retried
 *     scheduler tick or a double-submit can never create a second row for the
 *     same user+key (the DB unique index is the backstop; the dev store mirrors
 *     it).
 *  2. **No secrets in payload** — `payload` is render data only. Invite tokens,
 *     ticket credentials and national ids must never be passed here.
 *  3. **Owner-scoped reads** — a caller can only read/mark their own rows; a
 *     foreign id returns null (no existence leak).
 *  4. **Channel fan-out is recorded, not assumed** — each channel attempt gets
 *     a delivery row so a failed push never loses the in-app copy.
 */
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  notification as notificationTable,
  notificationDelivery as notificationDeliveryTable,
  notificationPreference as notificationPreferenceTable,
} from "@planchie/db";
import { Errors } from "@planchie/shared";
import { isDevNoDbMode } from "../dev-mode";
import {
  devGetNotification,
  devGetPreference,
  devInsertNotification,
  devListDeliveries,
  devListNotifications,
  devMarkAllRead,
  devMarkRead,
  devSetPreference,
  devUnreadCount,
  devUpsertDelivery,
  type DevNotification,
  type NotificationChannel,
  type NotificationKind,
} from "./dev-store";
import {
  externalChannelSuppression,
  isValidQuietTime,
  QUIET_HOURS_DEFAULT,
} from "./policy";

/** Postgres uuid guard — a non-uuid id would raise 22P02 instead of a clean miss. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

type NotificationRow = typeof notificationTable.$inferSelect;
type DeliveryRow = typeof notificationDeliveryTable.$inferSelect;
type PreferenceRow = typeof notificationPreferenceTable.$inferSelect;

function rowToView(n: NotificationRow): NotificationView {
  return {
    id: n.id,
    kind: n.kind as NotificationKind,
    title: n.title,
    body: n.body,
    href: n.href,
    payload: (n.payload ?? {}) as Record<string, unknown>,
    read: n.readAt !== null,
    createdAt: n.createdAt.toISOString(),
  };
}

function rowToPreference(p: PreferenceRow): PreferenceView {
  return {
    pushEnabled: p.pushEnabled,
    emailEnabled: p.emailEnabled,
    smsEnabled: p.smsEnabled,
    inviteEnabled: p.inviteEnabled,
    scheduleChangeEnabled: p.scheduleChangeEnabled,
    marketingEnabled: p.marketingEnabled,
    quietHoursEnabled: p.quietHoursEnabled,
    quietHoursStart: p.quietHoursStart,
    quietHoursEnd: p.quietHoursEnd,
  };
}

/** Defaults for a user with no preference row yet (mirrors the dev store). */
function defaultPreference(): PreferenceView {
  return {
    pushEnabled: true,
    emailEnabled: false,
    smsEnabled: false,
    inviteEnabled: true,
    scheduleChangeEnabled: true,
    marketingEnabled: false,
    quietHoursEnabled: false,
    quietHoursStart: QUIET_HOURS_DEFAULT.start,
    quietHoursEnd: QUIET_HOURS_DEFAULT.end,
  };
}

/** Read the caller's preference from the DB, falling back to defaults. */
async function readPreference(userId: string): Promise<PreferenceView> {
  const [row] = await db
    .select()
    .from(notificationPreferenceTable)
    .where(eq(notificationPreferenceTable.userId, userId))
    .limit(1);
  return row ? rowToPreference(row) : defaultPreference();
}

export const NOTIFICATION_KINDS = [
  "plan_invite",
  "plan_reminder",
  "plan_started",
  "plan_ended",
  "plan_cancelled",
  "membership_approved",
  "membership_rejected",
  "ticket_issued",
  "group_broadcast",
  "review_result",
  "marketing",
  "system",
] as const;

export const notificationKindSchema = z.enum(NOTIFICATION_KINDS);

export const createNotificationInput = z.object({
  userId: z.string().min(1),
  kind: notificationKindSchema,
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(1000),
  /** Relative in-app path only — never an absolute external URL. */
  href: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v.startsWith("/") && !v.startsWith("//"), "پیوند باید نسبی باشد")
    .optional(),
  payload: z.record(z.string(), z.unknown()).default({}),
  dedupeKey: z.string().trim().min(1).max(200),
  /** Channels to attempt. `in_app` is always recorded. */
  channels: z.array(z.enum(["in_app", "push", "email", "sms"])).default(["in_app"]),
});

export type CreateNotificationInput = z.input<typeof createNotificationInput>;

export interface NotificationView {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  href: string | null;
  payload: Record<string, unknown>;
  read: boolean;
  createdAt: string;
}

function toView(n: DevNotification): NotificationView {
  return {
    id: n.id,
    kind: n.kind,
    title: n.title,
    body: n.body,
    href: n.href,
    payload: n.payload,
    read: n.readAt !== null,
    createdAt: new Date(n.createdAt).toISOString(),
  };
}

function newId(): string {
  return `devnotif_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
}

/**
 * Create a notification for one user. Idempotent on (userId, dedupeKey):
 * a second call with the same key returns the existing row unchanged.
 */
export async function createNotification(
  input: CreateNotificationInput,
): Promise<{ notification: NotificationView; created: boolean }> {
  const parsed = createNotificationInput.parse(input);

  if (isDevNoDbMode()) {
    const now = Date.now();
    const row: DevNotification = {
      id: newId(),
      userId: parsed.userId,
      kind: parsed.kind,
      title: parsed.title,
      body: parsed.body,
      href: parsed.href ?? null,
      payload: parsed.payload,
      dedupeKey: parsed.dedupeKey,
      readAt: null,
      createdAt: now,
    };

    const inserted = devInsertNotification(row);
    const notification = inserted ?? findExisting(parsed.userId, parsed.dedupeKey);
    if (!notification) throw Errors.internal();

    // Record a delivery row per channel. `in_app` is always "sent" (the row
    // itself IS the in-app copy). Other channels are gated by the user's
    // preference (ST03): a muted category, disabled channel or quiet hours
    // records the delivery as "skipped" instead of "pending", so the in-app copy
    // is never lost and the worker never sends a suppressed message.
    const pref = devGetPreference(parsed.userId);
    const channels = new Set<NotificationChannel>(["in_app", ...parsed.channels]);
    for (const channel of channels) {
      if (channel === "in_app") {
        devUpsertDelivery({
          id: `devdel_${notification.id}_${channel}`,
          notificationId: notification.id,
          channel,
          status: "sent",
          attempts: 1,
          lastError: null,
          sentAt: now,
        });
        continue;
      }
      const suppression = externalChannelSuppression(parsed.kind, channel, pref, new Date(now));
      devUpsertDelivery({
        id: `devdel_${notification.id}_${channel}`,
        notificationId: notification.id,
        channel,
        status: suppression ? "skipped" : "pending",
        attempts: 0,
        lastError: suppression,
        sentAt: null,
      });
    }

    return { notification: toView(notification), created: inserted !== null };
  }

  // ── Production (DB) path ──────────────────────────────────────────────
  // Idempotent on (user_id, dedupe_key): the unique index is the backstop, so
  // a retried scheduler tick inserts exactly one row.
  const now = new Date();
  const insertedRows = await db
    .insert(notificationTable)
    .values({
      userId: parsed.userId,
      kind: parsed.kind,
      title: parsed.title,
      body: parsed.body,
      href: parsed.href ?? null,
      payload: parsed.payload,
      dedupeKey: parsed.dedupeKey,
    })
    .onConflictDoNothing({
      target: [notificationTable.userId, notificationTable.dedupeKey],
    })
    .returning();

  let notification = insertedRows[0];
  const created = Boolean(notification);
  if (!notification) {
    const [existing] = await db
      .select()
      .from(notificationTable)
      .where(
        and(
          eq(notificationTable.userId, parsed.userId),
          eq(notificationTable.dedupeKey, parsed.dedupeKey),
        ),
      )
      .limit(1);
    if (!existing) throw Errors.internal();
    notification = existing;
  }

  const pref = await readPreference(parsed.userId);
  const channels = new Set<NotificationChannel>(["in_app", ...parsed.channels]);
  for (const channel of channels) {
    const isInApp = channel === "in_app";
    const suppression = isInApp
      ? null
      : externalChannelSuppression(parsed.kind, channel, pref, now);
    const status = isInApp ? "sent" : suppression ? "skipped" : "pending";
    await db
      .insert(notificationDeliveryTable)
      .values({
        notificationId: notification.id,
        channel,
        status,
        attempts: isInApp ? "1" : "0",
        lastError: suppression,
        sentAt: isInApp ? now : null,
      })
      .onConflictDoUpdate({
        target: [notificationDeliveryTable.notificationId, notificationDeliveryTable.channel],
        set: {
          status,
          attempts: isInApp ? "1" : "0",
          lastError: suppression,
          sentAt: isInApp ? now : null,
          updatedAt: now,
        },
      });
  }

  return { notification: rowToView(notification), created };
}

function findExisting(userId: string, dedupeKey: string): DevNotification | null {
  return devListNotifications(userId).find((n) => n.dedupeKey === dedupeKey) ?? null;
}

/** The caller's notifications, newest first. Owner-scoped. */
export async function listMyNotifications(userId: string): Promise<NotificationView[]> {
  if (!userId) throw Errors.forbidden();
  if (isDevNoDbMode()) return devListNotifications(userId).map(toView);
  if (!isUuid(userId)) return [];
  const rows = await db
    .select()
    .from(notificationTable)
    .where(eq(notificationTable.userId, userId))
    .orderBy(desc(notificationTable.createdAt));
  return rows.map(rowToView);
}

/** Unread count for the header badge. Owner-scoped. */
export async function countMyUnread(userId: string): Promise<number> {
  if (!userId) throw Errors.forbidden();
  if (isDevNoDbMode()) return devUnreadCount(userId);
  if (!isUuid(userId)) return 0;
  const rows = await db
    .select({ id: notificationTable.id })
    .from(notificationTable)
    .where(and(eq(notificationTable.userId, userId), isNull(notificationTable.readAt)));
  return rows.length;
}

/** Mark one notification read. Foreign id → null (no existence leak). */
export async function markNotificationRead(
  id: string,
  userId: string,
): Promise<NotificationView | null> {
  if (!userId) throw Errors.forbidden();
  if (isDevNoDbMode()) {
    const n = devMarkRead(id, userId);
    return n ? toView(n) : null;
  }
  if (!isUuid(id) || !isUuid(userId)) return null;
  // Owner-scoped update: a foreign id matches zero rows → null (no leak).
  const updated = await db
    .update(notificationTable)
    .set({ readAt: new Date() })
    .where(and(eq(notificationTable.id, id), eq(notificationTable.userId, userId)))
    .returning();
  const row = updated[0];
  if (row) return rowToView(row);
  // Already read (or never existed): return the owner's row if it exists.
  const [existing] = await db
    .select()
    .from(notificationTable)
    .where(and(eq(notificationTable.id, id), eq(notificationTable.userId, userId)))
    .limit(1);
  return existing ? rowToView(existing) : null;
}

/** Mark all of the caller's notifications read. Returns how many changed. */
export async function markAllMyNotificationsRead(userId: string): Promise<number> {
  if (!userId) throw Errors.forbidden();
  if (isDevNoDbMode()) return devMarkAllRead(userId);
  if (!isUuid(userId)) return 0;
  const updated = await db
    .update(notificationTable)
    .set({ readAt: new Date() })
    .where(and(eq(notificationTable.userId, userId), isNull(notificationTable.readAt)))
    .returning({ id: notificationTable.id });
  return updated.length;
}

/** Owner-only read of one notification (used by tests + detail views). */
export async function getMyNotification(
  id: string,
  userId: string,
): Promise<NotificationView | null> {
  if (!userId) throw Errors.forbidden();
  if (isDevNoDbMode()) {
    const n = devGetNotification(id);
    if (!n || n.userId !== userId) return null;
    return toView(n);
  }
  if (!isUuid(id) || !isUuid(userId)) return null;
  const [row] = await db
    .select()
    .from(notificationTable)
    .where(and(eq(notificationTable.id, id), eq(notificationTable.userId, userId)))
    .limit(1);
  return row ? rowToView(row) : null;
}

export interface DeliveryView {
  channel: NotificationChannel;
  status: string;
  attempts: number;
  lastError: string | null;
}

/** Delivery rows for one notification the caller owns. */
export async function listMyDeliveries(
  notificationId: string,
  userId: string,
): Promise<DeliveryView[]> {
  if (!userId) throw Errors.forbidden();
  if (isDevNoDbMode()) {
    const n = devGetNotification(notificationId);
    if (!n || n.userId !== userId) return [];
    return devListDeliveries(notificationId).map((d) => ({
      channel: d.channel,
      status: d.status,
      attempts: d.attempts,
      lastError: d.lastError,
    }));
  }
  if (!isUuid(notificationId) || !isUuid(userId)) return [];
  // Owner-scoped: only deliveries of a notification the caller owns.
  const owned = await db
    .select({ id: notificationTable.id })
    .from(notificationTable)
    .where(
      and(eq(notificationTable.id, notificationId), eq(notificationTable.userId, userId)),
    )
    .limit(1);
  if (owned.length === 0) return [];
  const rows: DeliveryRow[] = await db
    .select()
    .from(notificationDeliveryTable)
    .where(eq(notificationDeliveryTable.notificationId, notificationId));
  return rows.map((d) => ({
    channel: d.channel as NotificationChannel,
    status: d.status,
    attempts: Number(d.attempts),
    lastError: d.lastError,
  }));
}

export interface PreferenceView {
  pushEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  inviteEnabled: boolean;
  scheduleChangeEnabled: boolean;
  marketingEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

function toPreferenceView(p: {
  pushEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  inviteEnabled: boolean;
  scheduleChangeEnabled: boolean;
  marketingEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}): PreferenceView {
  return {
    pushEnabled: p.pushEnabled,
    emailEnabled: p.emailEnabled,
    smsEnabled: p.smsEnabled,
    inviteEnabled: p.inviteEnabled,
    scheduleChangeEnabled: p.scheduleChangeEnabled,
    marketingEnabled: p.marketingEnabled,
    quietHoursEnabled: p.quietHoursEnabled,
    quietHoursStart: p.quietHoursStart,
    quietHoursEnd: p.quietHoursEnd,
  };
}

export async function getMyNotificationPreference(userId: string): Promise<PreferenceView> {
  if (!userId) throw Errors.forbidden();
  if (isDevNoDbMode()) return toPreferenceView(devGetPreference(userId));
  if (!isUuid(userId)) return defaultPreference();
  return readPreference(userId);
}

export const updatePreferenceInput = z.object({
  pushEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  smsEnabled: z.boolean().optional(),
  inviteEnabled: z.boolean().optional(),
  scheduleChangeEnabled: z.boolean().optional(),
  marketingEnabled: z.boolean().optional(),
  quietHoursEnabled: z.boolean().optional(),
  quietHoursStart: z
    .string()
    .refine(isValidQuietTime, "ساعت باید به شکل HH:MM باشد")
    .optional(),
  quietHoursEnd: z
    .string()
    .refine(isValidQuietTime, "ساعت باید به شکل HH:MM باشد")
    .optional(),
});

export async function updateMyNotificationPreference(
  userId: string,
  input: z.input<typeof updatePreferenceInput>,
): Promise<PreferenceView> {
  if (!userId) throw Errors.forbidden();
  const parsed = updatePreferenceInput.parse(input);

  if (isDevNoDbMode()) {
    const current = devGetPreference(userId);
    const next = devSetPreference({
      userId,
      pushEnabled: parsed.pushEnabled ?? current.pushEnabled,
      emailEnabled: parsed.emailEnabled ?? current.emailEnabled,
      smsEnabled: parsed.smsEnabled ?? current.smsEnabled,
      inviteEnabled: parsed.inviteEnabled ?? current.inviteEnabled,
      scheduleChangeEnabled: parsed.scheduleChangeEnabled ?? current.scheduleChangeEnabled,
      marketingEnabled: parsed.marketingEnabled ?? current.marketingEnabled,
      quietHoursEnabled: parsed.quietHoursEnabled ?? current.quietHoursEnabled,
      quietHoursStart: parsed.quietHoursStart ?? current.quietHoursStart ?? QUIET_HOURS_DEFAULT.start,
      quietHoursEnd: parsed.quietHoursEnd ?? current.quietHoursEnd ?? QUIET_HOURS_DEFAULT.end,
    });
    return toPreferenceView(next);
  }

  // ── Production (DB) path ──────────────────────────────────────────────
  if (!isUuid(userId)) throw Errors.forbidden();
  const current = await readPreference(userId);
  const next: PreferenceView = {
    pushEnabled: parsed.pushEnabled ?? current.pushEnabled,
    emailEnabled: parsed.emailEnabled ?? current.emailEnabled,
    smsEnabled: parsed.smsEnabled ?? current.smsEnabled,
    inviteEnabled: parsed.inviteEnabled ?? current.inviteEnabled,
    scheduleChangeEnabled: parsed.scheduleChangeEnabled ?? current.scheduleChangeEnabled,
    marketingEnabled: parsed.marketingEnabled ?? current.marketingEnabled,
    quietHoursEnabled: parsed.quietHoursEnabled ?? current.quietHoursEnabled,
    quietHoursStart: parsed.quietHoursStart ?? current.quietHoursStart ?? QUIET_HOURS_DEFAULT.start,
    quietHoursEnd: parsed.quietHoursEnd ?? current.quietHoursEnd ?? QUIET_HOURS_DEFAULT.end,
  };
  const now = new Date();
  await db
    .insert(notificationPreferenceTable)
    .values({
      userId,
      pushEnabled: next.pushEnabled,
      emailEnabled: next.emailEnabled,
      smsEnabled: next.smsEnabled,
      inviteEnabled: next.inviteEnabled,
      scheduleChangeEnabled: next.scheduleChangeEnabled,
      marketingEnabled: next.marketingEnabled,
      quietHoursEnabled: next.quietHoursEnabled,
      quietHoursStart: next.quietHoursStart,
      quietHoursEnd: next.quietHoursEnd,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: notificationPreferenceTable.userId,
      set: {
        pushEnabled: next.pushEnabled,
        emailEnabled: next.emailEnabled,
        smsEnabled: next.smsEnabled,
        inviteEnabled: next.inviteEnabled,
        scheduleChangeEnabled: next.scheduleChangeEnabled,
        marketingEnabled: next.marketingEnabled,
        quietHoursEnabled: next.quietHoursEnabled,
        quietHoursStart: next.quietHoursStart,
        quietHoursEnd: next.quietHoursEnd,
        updatedAt: now,
      },
    });
  return next;
}
