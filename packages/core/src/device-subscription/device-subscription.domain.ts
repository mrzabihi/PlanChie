import { DeviceSubscription } from "./device-subscription.entity";

/**
 * Device-subscription decisions (CIMO phase 6) — pure, testable, no DB.
 */

/** A minimal, well-formed subscription requires an https endpoint + two keys. */
export function isValidSubscription(raw: {
  endpoint?: unknown;
  p256dh?: unknown;
  auth?: unknown;
}): boolean {
  return (
    typeof raw.endpoint === "string" &&
    raw.endpoint.startsWith("https://") &&
    typeof raw.p256dh === "string" &&
    raw.p256dh.length > 0 &&
    typeof raw.auth === "string" &&
    raw.auth.length > 0
  );
}

/** Only deliver to a live, non-expired subscription. */
export function canDeliver(sub: DeviceSubscription, now: Date): boolean {
  return sub.canReceive(now);
}
