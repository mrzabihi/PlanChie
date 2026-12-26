import { beforeEach, describe, expect, it } from "vitest";
import { devResetDeviceSubscriptions } from "./dev-store";
import {
  listMyDeviceSubscriptions,
  registerDeviceSubscription,
  unregisterDeviceSubscription,
} from "./device-subscription.usecase";

const U1 = "user-1";
const U2 = "user-2";
const ENDPOINT = "https://push.example.com/sub/abc";

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  devResetDeviceSubscriptions();
});

describe("registerDeviceSubscription", () => {
  it("registers a valid subscription and lists it for the owner", async () => {
    const { subscription, created } = await registerDeviceSubscription(U1, {
      endpoint: ENDPOINT,
      p256dh: "p256dh-key",
      auth: "auth-secret",
      platform: "web",
    });
    expect(created).toBe(true);
    expect(subscription.endpoint).toBe(ENDPOINT);
    expect(subscription.platform).toBe("web");

    const list = await listMyDeviceSubscriptions(U1);
    expect(list).toHaveLength(1);
    expect(list[0]?.endpoint).toBe(ENDPOINT);
  });

  it("is idempotent on the endpoint — re-subscribing updates keys, not duplicates", async () => {
    await registerDeviceSubscription(U1, {
      endpoint: ENDPOINT,
      p256dh: "old-key",
      auth: "old-auth",
    });
    const second = await registerDeviceSubscription(U1, {
      endpoint: ENDPOINT,
      p256dh: "new-key",
      auth: "new-auth",
    });
    expect(second.created).toBe(false);
    expect(await listMyDeviceSubscriptions(U1)).toHaveLength(1);
  });

  it("re-attaches the same browser to the current user on re-subscribe", async () => {
    await registerDeviceSubscription(U1, {
      endpoint: ENDPOINT,
      p256dh: "k",
      auth: "a",
    });
    await registerDeviceSubscription(U2, {
      endpoint: ENDPOINT,
      p256dh: "k",
      auth: "a",
    });
    expect(await listMyDeviceSubscriptions(U1)).toHaveLength(0);
    expect(await listMyDeviceSubscriptions(U2)).toHaveLength(1);
  });

  it("rejects a non-https endpoint", async () => {
    await expect(
      registerDeviceSubscription(U1, {
        endpoint: "http://push.example.com/sub/abc",
        p256dh: "k",
        auth: "a",
      }),
    ).rejects.toThrow();
    expect(await listMyDeviceSubscriptions(U1)).toHaveLength(0);
  });

  it("rejects a missing key", async () => {
    await expect(
      registerDeviceSubscription(U1, {
        endpoint: ENDPOINT,
        p256dh: "",
        auth: "a",
      }),
    ).rejects.toThrow();
  });

  it("excludes an expired subscription from the live list", async () => {
    await registerDeviceSubscription(U1, {
      endpoint: ENDPOINT,
      p256dh: "k",
      auth: "a",
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    });
    expect(await listMyDeviceSubscriptions(U1)).toHaveLength(0);
  });
});

describe("unregisterDeviceSubscription", () => {
  it("removes the owner's subscription", async () => {
    await registerDeviceSubscription(U1, { endpoint: ENDPOINT, p256dh: "k", auth: "a" });
    const result = await unregisterDeviceSubscription(U1, ENDPOINT);
    expect(result.removed).toBe(true);
    expect(await listMyDeviceSubscriptions(U1)).toHaveLength(0);
  });

  it("is owner-scoped — another user cannot remove it", async () => {
    await registerDeviceSubscription(U1, { endpoint: ENDPOINT, p256dh: "k", auth: "a" });
    const result = await unregisterDeviceSubscription(U2, ENDPOINT);
    expect(result.removed).toBe(false);
    expect(await listMyDeviceSubscriptions(U1)).toHaveLength(1);
  });
});
