import { describe, it, expect } from "vitest";
import { DeviceSubscription, type DeviceSubscriptionProps } from "./device-subscription.entity";
import { isValidSubscription, canDeliver } from "./device-subscription.domain";

const now = new Date("2026-12-06T20:00:00+03:30");

function sub(overrides: Partial<DeviceSubscriptionProps> = {}): DeviceSubscription {
  return DeviceSubscription.fromPersistence({
    id: "ds1",
    userId: "u1",
    endpoint: "https://push.example.com/abc",
    platform: "web",
    expiresAt: null,
    lastUsedAt: now,
    ...overrides,
  });
}

describe("DeviceSubscription entity", () => {
  it("isExpired only when an expiry is in the past", () => {
    expect(sub({ expiresAt: new Date("2026-12-06T19:00:00+03:30") }).isExpired(now)).toBe(true);
    expect(sub({ expiresAt: new Date("2026-12-06T21:00:00+03:30") }).isExpired(now)).toBe(false);
    expect(sub({ expiresAt: null }).isExpired(now)).toBe(false);
  });
});

describe("isValidSubscription", () => {
  it("requires https endpoint + two keys", () => {
    expect(isValidSubscription({ endpoint: "https://x.io/e", p256dh: "a", auth: "b" })).toBe(true);
    expect(isValidSubscription({ endpoint: "http://x.io/e", p256dh: "a", auth: "b" })).toBe(false);
    expect(isValidSubscription({ endpoint: "https://x.io/e", p256dh: "", auth: "b" })).toBe(false);
    expect(isValidSubscription({ endpoint: "https://x.io/e", p256dh: "a", auth: "" })).toBe(false);
    expect(isValidSubscription({})).toBe(false);
  });
});

describe("canDeliver", () => {
  it("delivers only to live subscriptions", () => {
    expect(canDeliver(sub(), now)).toBe(true);
    expect(canDeliver(sub({ expiresAt: new Date("2026-12-06T19:00:00+03:30") }), now)).toBe(false);
  });
});
