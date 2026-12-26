import { afterEach, describe, expect, it } from "vitest";
import { createECDH } from "node:crypto";
import {
  DevNotificationAdapter,
  EmailNotificationAdapter,
  getNotificationChannelAdapter,
  NullNotificationAdapter,
  SmsNotificationAdapter,
  WebPushNotificationAdapter,
} from "./delivery-adapter";

const ENV_KEYS = [
  "NODE_ENV",
  "VAPID_PUBLIC_KEY",
  "VAPID_PRIVATE_KEY",
  "VAPID_SUBJECT",
  "EMAIL_PROVIDER",
  "EMAIL_API_KEY",
  "EMAIL_FROM",
  "EMAIL_WEBHOOK_URL",
  "SMS_PROVIDER",
  "SMS_API_KEY",
  "SMS_WEBHOOK_URL",
] as const;

const saved: Record<string, string | undefined> = {};
for (const k of ENV_KEYS) saved[k] = process.env[k];

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

function clearProviderEnv() {
  for (const k of ENV_KEYS) delete process.env[k];
}

function validVapid() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return {
    VAPID_PUBLIC_KEY: ecdh.getPublicKey().toString("base64url"),
    VAPID_PRIVATE_KEY: ecdh.getPrivateKey().toString("base64url"),
    VAPID_SUBJECT: "mailto:ops@planchie.com",
  };
}

describe("getNotificationChannelAdapter", () => {
  it("returns the dev simulator outside production when no provider is configured", () => {
    clearProviderEnv();
    process.env.NODE_ENV = "development";
    expect(getNotificationChannelAdapter("push")).toBeInstanceOf(DevNotificationAdapter);
    expect(getNotificationChannelAdapter("email")).toBeInstanceOf(DevNotificationAdapter);
    expect(getNotificationChannelAdapter("sms")).toBeInstanceOf(DevNotificationAdapter);
  });

  it("fails closed in production when no provider is configured", () => {
    clearProviderEnv();
    process.env.NODE_ENV = "production";
    expect(getNotificationChannelAdapter("push")).toBeInstanceOf(NullNotificationAdapter);
    expect(getNotificationChannelAdapter("email")).toBeInstanceOf(NullNotificationAdapter);
    expect(getNotificationChannelAdapter("sms")).toBeInstanceOf(NullNotificationAdapter);
  });

  it("returns the real Web Push adapter when VAPID is configured", () => {
    clearProviderEnv();
    process.env.NODE_ENV = "production";
    Object.assign(process.env, validVapid());
    const adapter = getNotificationChannelAdapter("push");
    expect(adapter).toBeInstanceOf(WebPushNotificationAdapter);
    expect(adapter.delivers).toBe(true);
  });

  it("returns the real email adapter when EMAIL_PROVIDER is configured", () => {
    clearProviderEnv();
    process.env.NODE_ENV = "production";
    process.env.EMAIL_PROVIDER = "resend";
    process.env.EMAIL_API_KEY = "k";
    process.env.EMAIL_FROM = "no-reply@planchie.com";
    expect(getNotificationChannelAdapter("email")).toBeInstanceOf(EmailNotificationAdapter);
  });

  it("returns the real SMS adapter when SMS_PROVIDER is configured", () => {
    clearProviderEnv();
    process.env.NODE_ENV = "production";
    process.env.SMS_PROVIDER = "kavenegar";
    process.env.SMS_API_KEY = "k";
    expect(getNotificationChannelAdapter("sms")).toBeInstanceOf(SmsNotificationAdapter);
  });

  it("the fail-closed adapter throws a recognizable message", async () => {
    const adapter = new NullNotificationAdapter();
    await expect(
      adapter.send({ notificationId: "n", to: "", title: "t", body: "b", href: null }),
    ).rejects.toThrow(/No notification provider/);
  });
});
