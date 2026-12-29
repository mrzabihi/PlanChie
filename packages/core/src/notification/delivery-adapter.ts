/**
 * Notification channel delivery boundary (ST03).
 *
 * Mirrors the OTP `sms-adapter.ts` / `email-adapter.ts` pattern: the delivery
 * worker never talks to a provider directly — it calls a channel adapter.
 *
 * - A real provider is returned when its credentials are present in env:
 *     push  → VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY + VAPID_SUBJECT
 *     email → EMAIL_PROVIDER=resend|webhook (+ EMAIL_API_KEY / EMAIL_FROM / EMAIL_WEBHOOK_URL)
 *     sms   → SMS_PROVIDER=kavenegar|webhook (+ SMS_API_KEY / SMS_WEBHOOK_URL)
 * - Local development with no provider: a no-op adapter that records nothing
 *   and exposes nothing (the delivery row is still marked `sent` so the
 *   pipeline is testable end to end).
 * - Production with no provider configured: a fail-closed adapter that throws,
 *   so the worker records the delivery as `failed` with a sanitized error
 *   instead of pretending a message was sent.
 *
 * No provider SDK is required — every adapter is fetch-based.
 */
import { readEmailProviderConfig, sendEmailNotification } from "./providers/email";
import { readSmsProviderConfig, sendSmsNotification } from "./providers/sms";
import {
  PushSubscriptionGoneError,
  readWebPushConfig,
  sendWebPush,
} from "./providers/web-push";

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface NotificationDeliveryMessage {
  notificationId: string;
  /** Destination address (email or E.164 phone). Never logged. */
  to: string;
  title: string;
  body: string;
  /** Relative in-app path, or null. */
  href: string | null;
  /** Push only: the browser subscription to encrypt to. */
  push?: PushTarget;
}

export interface NotificationChannelAdapter {
  /** Human-readable provider name, for logs/health (never includes secrets). */
  readonly name: string;
  /** True when this adapter actually delivers messages. */
  readonly delivers: boolean;
  send(message: NotificationDeliveryMessage): Promise<void>;
}

/** Local dev: pretends to send, exposes nothing. */
export class DevNotificationAdapter implements NotificationChannelAdapter {
  readonly name = "dev-simulated";
  readonly delivers = false;
  async send(): Promise<void> {
    // Intentionally a no-op.
  }
}

/** Production with no provider configured: fail closed. */
export class NullNotificationAdapter implements NotificationChannelAdapter {
  readonly name = "unconfigured";
  readonly delivers = false;
  async send(_message: NotificationDeliveryMessage): Promise<void> {
    throw new Error("No notification provider is configured for this channel.");
  }
}

/** Real Web Push adapter (VAPID + aes128gcm). */
export class WebPushNotificationAdapter implements NotificationChannelAdapter {
  readonly name = "web-push";
  readonly delivers = true;
  constructor(private readonly config: NonNullable<ReturnType<typeof readWebPushConfig>>) {}
  async send(message: NotificationDeliveryMessage): Promise<void> {
    if (!message.push) throw new Error("push target missing");
    const payload = JSON.stringify({
      title: message.title,
      body: message.body,
      href: message.href,
      tag: message.notificationId,
    });
    await sendWebPush(this.config, {
      endpoint: message.push.endpoint,
      p256dh: message.push.p256dh,
      auth: message.push.auth,
      payload,
    });
  }
}

/** Real email adapter (Resend or webhook). */
export class EmailNotificationAdapter implements NotificationChannelAdapter {
  readonly name: string;
  readonly delivers = true;
  constructor(private readonly config: NonNullable<ReturnType<typeof readEmailProviderConfig>>) {
    this.name = `email:${config.provider}`;
  }
  async send(message: NotificationDeliveryMessage): Promise<void> {
    await sendEmailNotification(this.config, {
      to: message.to,
      title: message.title,
      body: message.body,
      href: message.href,
    });
  }
}

/** Real SMS adapter (Kavenegar or webhook). */
export class SmsNotificationAdapter implements NotificationChannelAdapter {
  readonly name: string;
  readonly delivers = true;
  constructor(private readonly config: NonNullable<ReturnType<typeof readSmsProviderConfig>>) {
    this.name = `sms:${config.provider}`;
  }
  async send(message: NotificationDeliveryMessage): Promise<void> {
    await sendSmsNotification(this.config, {
      to: message.to,
      title: message.title,
      body: message.body,
      href: message.href,
    });
  }
}

export type NotificationChannelKind = "push" | "email" | "sms";

/**
 * Resolve the active adapter for a channel. A real provider is used when its
 * credentials are present; otherwise production fails closed and local dev
 * simulates delivery.
 */
export function getNotificationChannelAdapter(
  channel: NotificationChannelKind,
): NotificationChannelAdapter {
  if (channel === "push") {
    const config = readWebPushConfig();
    if (config) return new WebPushNotificationAdapter(config);
  } else if (channel === "email") {
    const config = readEmailProviderConfig();
    if (config) return new EmailNotificationAdapter(config);
  } else {
    const config = readSmsProviderConfig();
    if (config) return new SmsNotificationAdapter(config);
  }
  if (process.env.NODE_ENV === "production") {
    return new NullNotificationAdapter();
  }
  return new DevNotificationAdapter();
}

export { PushSubscriptionGoneError };
