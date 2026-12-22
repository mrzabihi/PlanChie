/**
 * Notification channel delivery boundary (ST03).
 *
 * Mirrors the OTP `sms-adapter.ts` / `email-adapter.ts` pattern: the delivery
 * worker never talks to a provider directly — it calls a channel adapter.
 *
 * - Local development: a no-op adapter that records nothing and exposes
 *   nothing (the delivery row is still marked `sent` so the pipeline is
 *   testable end to end).
 * - Production with no provider configured: a fail-closed adapter that throws,
 *   so the worker records the delivery as `failed` with a sanitized error
 *   instead of pretending a message was sent.
 *
 * A real provider (Kavenegar / SMS.ir / Resend / web-push) plugs in here later
 * by returning its own adapter when its credentials are present.
 */

export interface NotificationDeliveryMessage {
  notificationId: string;
  /** Destination address (email or E.164 phone). Never logged. */
  to: string;
  title: string;
  body: string;
  /** Relative in-app path, or null. */
  href: string | null;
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
  async send(): Promise<void> {
    throw new Error("No notification provider is configured for this channel.");
  }
}

export type NotificationChannelKind = "push" | "email" | "sms";

/**
 * Resolve the active adapter for a channel. A real provider plugs in here
 * later by returning its own adapter when its credentials are present.
 */
export function getNotificationChannelAdapter(
  _channel: NotificationChannelKind,
): NotificationChannelAdapter {
  if (process.env.NODE_ENV === "production") {
    return new NullNotificationAdapter();
  }
  return new DevNotificationAdapter();
}
