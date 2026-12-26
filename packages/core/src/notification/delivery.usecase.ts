/**
 * Notification delivery worker (ST03).
 *
 * Drains `notification_delivery` rows whose status is `pending` and hands each
 * one to the channel adapter. Design rules:
 *
 *  1. **Recipient re-read at send time** — the user's preference is re-read
 *     when the worker runs, not frozen at creation. A preference changed after
 *     the notification was queued is honoured (suppressed → `skipped`).
 *  2. **No PII in errors** — a failure records a short sanitized code, never
 *     the destination address or provider response body.
 *  3. **Idempotent** — a row is only processed while `pending`; a successful
 *     send flips it to `sent` with `sentAt`, so a re-run never double-sends.
 *  4. **Honest** — with no provider configured the adapter throws and the row
 *     is recorded `failed` (never a fake `sent`).
 *
 * Destination resolution (production):
 *   - email → `user.email`
 *   - sms   → `decryptPhone(user.phone_enc)` (null when `PHONE_ENC_KEY` is absent)
 *   - push  → every live `device_subscription` row for the user
 *
 * The worker is invoked by an internal cron route guarded by `CRON_SECRET`.
 */
import { and, eq, gt, isNull, or } from "drizzle-orm";
import {
  db,
  deviceSubscription as deviceSubscriptionTable,
  notification as notificationTable,
  notificationDelivery as notificationDeliveryTable,
  notificationPreference as notificationPreferenceTable,
  user as userTable,
} from "@planchie/db";
import { decryptPhone } from "../auth/phone-encryption";
import { isDevNoDbMode } from "../dev-mode";
import {
  devGetNotification,
  devGetPreference,
  devListPendingDeliveries,
  devUpdateDelivery,
} from "./dev-store";
import { externalChannelSuppression } from "./policy";
import {
  getNotificationChannelAdapter,
  PushSubscriptionGoneError,
  type NotificationChannelKind,
  type PushTarget,
} from "./delivery-adapter";

export interface DeliveryRunResult {
  processed: number;
  sent: number;
  skipped: number;
  failed: number;
}

/** Sanitized error code — never includes the destination or provider body. */
function sanitizeError(err: unknown): string {
  if (err instanceof PushSubscriptionGoneError) return "push_subscription_gone";
  if (err instanceof Error && err.message.includes("No notification provider")) {
    return "provider_unconfigured";
  }
  return "provider_error";
}

/**
 * Process up to `limit` pending external-channel deliveries.
 *
 * `in_app` rows are never pending (they are recorded `sent` at creation), so
 * only push/email/sms rows are drained here.
 */
export async function processPendingDeliveries(limit = 50): Promise<DeliveryRunResult> {
  const result: DeliveryRunResult = { processed: 0, sent: 0, skipped: 0, failed: 0 };

  if (isDevNoDbMode()) {
    const pending = devListPendingDeliveries(limit);
    for (const d of pending) {
      const n = devGetNotification(d.notificationId);
      if (!n) continue;
      result.processed++;
      const pref = devGetPreference(n.userId);
      const suppression = externalChannelSuppression(
        n.kind,
        d.channel as NotificationChannelKind,
        pref,
        new Date(),
      );
      if (suppression) {
        devUpdateDelivery(d.notificationId, d.channel, {
          status: "skipped",
          lastError: suppression,
        });
        result.skipped++;
        continue;
      }
      try {
        await getNotificationChannelAdapter(d.channel as NotificationChannelKind).send({
          notificationId: n.id,
          to: "",
          title: n.title,
          body: n.body,
          href: n.href,
        });
        devUpdateDelivery(d.notificationId, d.channel, {
          status: "sent",
          attempts: d.attempts + 1,
          lastError: null,
          sentAt: Date.now(),
        });
        result.sent++;
      } catch (err) {
        devUpdateDelivery(d.notificationId, d.channel, {
          status: "failed",
          attempts: d.attempts + 1,
          lastError: sanitizeError(err),
        });
        result.failed++;
      }
    }
    return result;
  }

  // ── Production (DB) path ──────────────────────────────────────────────
  const pending = await db
    .select({
      deliveryId: notificationDeliveryTable.id,
      notificationId: notificationDeliveryTable.notificationId,
      channel: notificationDeliveryTable.channel,
      attempts: notificationDeliveryTable.attempts,
      kind: notificationTable.kind,
      title: notificationTable.title,
      body: notificationTable.body,
      href: notificationTable.href,
      userId: notificationTable.userId,
    })
    .from(notificationDeliveryTable)
    .innerJoin(
      notificationTable,
      eq(notificationTable.id, notificationDeliveryTable.notificationId),
    )
    .where(eq(notificationDeliveryTable.status, "pending"))
    .limit(limit);

  for (const row of pending) {
    result.processed++;
    const channel = row.channel as NotificationChannelKind;
    const attempts = Number(row.attempts) + 1;

    // Re-read the preference at send time.
    const [prefRow] = await db
      .select()
      .from(notificationPreferenceTable)
      .where(eq(notificationPreferenceTable.userId, row.userId))
      .limit(1);
    const pref = prefRow
      ? {
          pushEnabled: prefRow.pushEnabled,
          emailEnabled: prefRow.emailEnabled,
          smsEnabled: prefRow.smsEnabled,
          inviteEnabled: prefRow.inviteEnabled,
          scheduleChangeEnabled: prefRow.scheduleChangeEnabled,
          marketingEnabled: prefRow.marketingEnabled,
          quietHoursEnabled: prefRow.quietHoursEnabled,
          quietHoursStart: prefRow.quietHoursStart,
          quietHoursEnd: prefRow.quietHoursEnd,
        }
      : {
          pushEnabled: true,
          emailEnabled: false,
          smsEnabled: false,
          inviteEnabled: true,
          scheduleChangeEnabled: true,
          marketingEnabled: false,
          quietHoursEnabled: false,
          quietHoursStart: "22:00",
          quietHoursEnd: "08:00",
        };

    const suppression = externalChannelSuppression(row.kind, channel, pref, new Date());
    if (suppression) {
      await db
        .update(notificationDeliveryTable)
        .set({ status: "skipped", lastError: suppression, updatedAt: new Date() })
        .where(
          and(
            eq(notificationDeliveryTable.id, row.deliveryId),
            eq(notificationDeliveryTable.status, "pending"),
          ),
        );
      result.skipped++;
      continue;
    }

    // Resolve the destination for this channel.
    const [recipient] = await db
      .select({ email: userTable.email, phoneEnc: userTable.phoneEnc })
      .from(userTable)
      .where(eq(userTable.id, row.userId))
      .limit(1);

    let destination: string | null = null;
    let pushTargets: PushTarget[] = [];
    if (channel === "email") {
      destination = recipient?.email ?? null;
    } else if (channel === "sms") {
      destination = decryptPhone(recipient?.phoneEnc ?? null);
    } else {
      const now = new Date();
      const subs = await db
        .select({
          endpoint: deviceSubscriptionTable.endpoint,
          p256dh: deviceSubscriptionTable.p256dh,
          auth: deviceSubscriptionTable.auth,
        })
        .from(deviceSubscriptionTable)
        .where(
          and(
            eq(deviceSubscriptionTable.userId, row.userId),
            or(
              isNull(deviceSubscriptionTable.expiresAt),
              gt(deviceSubscriptionTable.expiresAt, now),
            ),
          ),
        );
      pushTargets = subs;
    }

    const hasDestination = channel === "push" ? pushTargets.length > 0 : destination !== null;
    if (!hasDestination) {
      await db
        .update(notificationDeliveryTable)
        .set({
          status: "failed",
          attempts: String(attempts),
          lastError: "destination_unavailable",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(notificationDeliveryTable.id, row.deliveryId),
            eq(notificationDeliveryTable.status, "pending"),
          ),
        );
      result.failed++;
      continue;
    }

    try {
      const adapter = getNotificationChannelAdapter(channel);
      if (channel === "push") {
        // Fan out to every live subscription; prune ones the push service
        // reports as gone (404/410). One success is enough to mark `sent`.
        let delivered = 0;
        let lastErr: unknown = null;
        for (const target of pushTargets) {
          try {
            await adapter.send({
              notificationId: row.notificationId,
              to: target.endpoint,
              title: row.title,
              body: row.body,
              href: row.href,
              push: target,
            });
            delivered++;
          } catch (err) {
            lastErr = err;
            if (err instanceof PushSubscriptionGoneError) {
              await db
                .delete(deviceSubscriptionTable)
                .where(eq(deviceSubscriptionTable.endpoint, target.endpoint));
            }
          }
        }
        if (delivered === 0) throw lastErr ?? new Error("push delivery failed");
      } else {
        await adapter.send({
          notificationId: row.notificationId,
          to: destination!,
          title: row.title,
          body: row.body,
          href: row.href,
        });
      }
      await db
        .update(notificationDeliveryTable)
        .set({
          status: "sent",
          attempts: String(attempts),
          lastError: null,
          sentAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(notificationDeliveryTable.id, row.deliveryId),
            eq(notificationDeliveryTable.status, "pending"),
          ),
        );
      result.sent++;
    } catch (err) {
      await db
        .update(notificationDeliveryTable)
        .set({
          status: "failed",
          attempts: String(attempts),
          lastError: sanitizeError(err),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(notificationDeliveryTable.id, row.deliveryId),
            eq(notificationDeliveryTable.status, "pending"),
          ),
        );
      result.failed++;
    }
  }

  return result;
}
