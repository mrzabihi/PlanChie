import { describe, expect, it } from "vitest";
import { createECDH, createDecipheriv, hkdfSync } from "node:crypto";
import {
  encryptPushPayload,
  readWebPushConfig,
  sendWebPush,
  PushSubscriptionGoneError,
} from "./web-push";
import { readEmailProviderConfig, sendEmailNotification } from "./email";
import { readSmsProviderConfig, sendSmsNotification } from "./sms";

/** Generate a browser-like subscription keypair + auth secret. */
function makeSubscriptionKeys() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const p256dh = ecdh.getPublicKey().toString("base64url");
  const auth = Buffer.alloc(16, 7).toString("base64url");
  return { ecdh, p256dh, auth };
}

/** Decrypt an aes128gcm body the way a browser would (RFC 8291). */
function decryptPushPayload(body: Buffer, ecdh: ReturnType<typeof createECDH>, authB64u: string) {
  const salt = body.subarray(0, 16);
  const idlen = body[20]!;
  const asPublic = body.subarray(21, 21 + idlen);
  const ciphertext = body.subarray(21 + idlen);
  const authSecret = Buffer.from(authB64u, "base64url");
  const shared = ecdh.computeSecret(asPublic);
  const ikm = Buffer.from(
    hkdfSync(
      "sha256",
      shared,
      authSecret,
      Buffer.concat([Buffer.from("WebPush: info\0"), ecdh.getPublicKey(), asPublic]),
      32,
    ),
  );
  const cek = Buffer.from(
    hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16),
  );
  const nonce = Buffer.from(
    hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12),
  );
  const tag = ciphertext.subarray(ciphertext.length - 16);
  const data = ciphertext.subarray(0, ciphertext.length - 16);
  const decipher = createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(data), decipher.final()]);
  // strip the 0x02 last-record delimiter
  return plain.subarray(0, plain.length - 1).toString("utf8");
}

describe("web-push provider", () => {
  it("encrypts a payload that the browser can decrypt (RFC 8291)", () => {
    const { ecdh, p256dh, auth } = makeSubscriptionKeys();
    const payload = JSON.stringify({ title: "سلام", body: "متن", href: "/plans/1" });
    const body = encryptPushPayload(Buffer.from(payload, "utf8"), p256dh, auth);
    expect(decryptPushPayload(body, ecdh, auth)).toBe(payload);
  });

  it("readWebPushConfig returns null when any VAPID var is missing", () => {
    expect(readWebPushConfig({} as NodeJS.ProcessEnv)).toBeNull();
    expect(
      readWebPushConfig({
        VAPID_PUBLIC_KEY: "x",
        VAPID_PRIVATE_KEY: "y",
      } as NodeJS.ProcessEnv),
    ).toBeNull();
  });

  it("readWebPushConfig rejects a malformed key length", () => {
    expect(
      readWebPushConfig({
        VAPID_PUBLIC_KEY: Buffer.alloc(10).toString("base64url"),
        VAPID_PRIVATE_KEY: Buffer.alloc(32).toString("base64url"),
        VAPID_SUBJECT: "mailto:ops@planchie.com",
      } as NodeJS.ProcessEnv),
    ).toBeNull();
  });

  it("sendWebPush throws PushSubscriptionGoneError on 410", async () => {
    const { p256dh, auth } = makeSubscriptionKeys();
    const vapid = createECDH("prime256v1");
    vapid.generateKeys();
    const config = {
      publicKey: vapid.getPublicKey().toString("base64url"),
      privateKey: vapid.getPrivateKey().toString("base64url"),
      subject: "mailto:ops@planchie.com",
    };
    const fakeFetch = (async () => new Response(null, { status: 410 })) as unknown as typeof fetch;
    await expect(
      sendWebPush(
        config,
        { endpoint: "https://push.example.com/x", p256dh, auth, payload: "{}" },
        fakeFetch,
      ),
    ).rejects.toBeInstanceOf(PushSubscriptionGoneError);
  });
});

describe("email provider", () => {
  it("readEmailProviderConfig requires provider credentials", () => {
    expect(readEmailProviderConfig({} as NodeJS.ProcessEnv)).toBeNull();
    expect(
      readEmailProviderConfig({ EMAIL_PROVIDER: "resend" } as NodeJS.ProcessEnv),
    ).toBeNull();
    expect(
      readEmailProviderConfig({
        EMAIL_PROVIDER: "resend",
        EMAIL_API_KEY: "k",
        EMAIL_FROM: "no-reply@planchie.com",
      } as NodeJS.ProcessEnv),
    ).not.toBeNull();
  });

  it("sendEmailNotification posts to Resend with an absolute link", async () => {
    const captured: { url?: string; body?: unknown } = {};
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      captured.url = url;
      captured.body = JSON.parse(String(init?.body));
      return new Response(null, { status: 200 });
    }) as unknown as typeof fetch;
    await sendEmailNotification(
      {
        provider: "resend",
        apiKey: "k",
        from: "no-reply@planchie.com",
        appUrl: "https://app.planchie.com",
      },
      { to: "a@b.com", title: "سلام", body: "متن", href: "/plans/1" },
      fakeFetch,
    );
    expect(captured.url).toBe("https://api.resend.com/emails");
    expect((captured.body as { text: string }).text).toContain("https://app.planchie.com/plans/1");
  });

  it("sendEmailNotification rejects an off-origin href", async () => {
    const captured: { body?: unknown } = {};
    const fakeFetch = (async (_url: string, init?: RequestInit) => {
      captured.body = JSON.parse(String(init?.body));
      return new Response(null, { status: 200 });
    }) as unknown as typeof fetch;
    await sendEmailNotification(
      {
        provider: "resend",
        apiKey: "k",
        from: "no-reply@planchie.com",
        appUrl: "https://app.planchie.com",
      },
      { to: "a@b.com", title: "سلام", body: "متن", href: "https://evil.example/x" },
      fakeFetch,
    );
    expect((captured.body as { text: string }).text).not.toContain("evil.example");
  });
});

describe("sms provider", () => {
  it("readSmsProviderConfig requires provider credentials", () => {
    expect(readSmsProviderConfig({} as NodeJS.ProcessEnv)).toBeNull();
    expect(readSmsProviderConfig({ SMS_PROVIDER: "kavenegar" } as NodeJS.ProcessEnv)).toBeNull();
    expect(
      readSmsProviderConfig({
        SMS_PROVIDER: "kavenegar",
        SMS_API_KEY: "k",
      } as NodeJS.ProcessEnv),
    ).not.toBeNull();
  });

  it("sendSmsNotification posts to Kavenegar with the receptor", async () => {
    const captured: { url?: string; body?: string } = {};
    const fakeFetch = (async (url: string, init?: RequestInit) => {
      captured.url = url;
      captured.body = String(init?.body);
      return new Response(null, { status: 200 });
    }) as unknown as typeof fetch;
    await sendSmsNotification(
      { provider: "kavenegar", apiKey: "k", appUrl: "https://app.planchie.com" },
      { to: "+989121234567", title: "سلام", body: "متن", href: "/plans/1" },
      fakeFetch,
    );
    expect(captured.url).toContain("api.kavenegar.com");
    expect(captured.body).toContain("receptor=%2B989121234567");
  });
});
