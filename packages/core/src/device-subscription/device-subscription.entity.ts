import type { DevicePlatform } from "@planchie/db";

/**
 * DeviceSubscription domain entity (CIMO phase 6) — a Web Push subscription.
 * Pure, framework/DB-independent; the actual push delivery lives in an adapter
 * (needs VAPID signing + a push service).
 */

export interface DeviceSubscriptionProps {
  id: string;
  userId: string | null;
  endpoint: string;
  platform: DevicePlatform | null;
  expiresAt: Date | null;
  lastUsedAt: Date;
}

export class DeviceSubscription {
  private constructor(private readonly props: DeviceSubscriptionProps) {}

  static fromPersistence(props: DeviceSubscriptionProps): DeviceSubscription {
    return new DeviceSubscription(props);
  }

  get id(): string {
    return this.props.id;
  }
  get userId(): string | null {
    return this.props.userId;
  }
  get endpoint(): string {
    return this.props.endpoint;
  }
  get platform(): DevicePlatform | null {
    return this.props.platform;
  }

  /** A subscription is expired when the push service gave an expiry in the past. */
  isExpired(now: Date): boolean {
    return this.props.expiresAt !== null && this.props.expiresAt <= now;
  }

  /** Whether it can still receive a push right now. */
  canReceive(now: Date): boolean {
    return !this.isExpired(now);
  }

  toJSON(): DeviceSubscriptionProps {
    return { ...this.props };
  }
}
