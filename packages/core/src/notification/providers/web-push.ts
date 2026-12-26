/**
 * Web Push provider (RFC 8030 + RFC 8291 + RFC 8292 VAPID).
 *
 * Implemented with `node:crypto` only — no `web-push` dependency. The adapter
 * is returned only when all three VAPID env vars are present:
 *
 *   VAPID_PUBLIC_KEY   base64url uncompressed P-256 point (65 bytes)
 *   VAPID_PRIVATE_KEY  base64url P-256 scalar (32 bytes)
 *   VAPID_SUBJECT      mailto: or https: contact for the push service
 *
 * With any of them missing the factory falls back to the fail-closed adapter,
 * so a delivery is recorded `failed` (`provider_unconfigured`) instead of
 * pretending a push was sent.
 *
 * Security notes:
 *  - The payload is encrypted to the subscription's own `p256dh` key with a
 *    fresh ephemeral ECDH keypair per message (RFC 8291 aes128gcm).
 *  - The VAPID JWT is scoped to the push service origin (`aud`) and expires in
 *    12 hours.
 *  - A 404/410 from the push service means the subscription is gone; the
 *    adapter throws `PushSubscriptionGoneError` so the worker can prune it.
 */
import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  hkdfSync,
  randomBytes,
  sign,
  type KeyObject,
} from "node:crypto";

export class PushSubscriptionGoneError extends Error {
  constructor() {
    super("push_subscription_gone");
    this.name = "PushSubscriptionGoneError";
  }
}

export interface WebPushConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/** Read VAPID config from env; null when any part is missing or malformed. */
export function readWebPushConfig(env: NodeJS.ProcessEnv = process.env): WebPushConfig | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  const subject = env.VAPID_SUBJECT?.trim();
  if (!publicKey || !privateKey || !subject) return null;
  if (!/^mailto:|^https:\/\//.test(subject)) return null;
  try {
    if (Buffer.from(privateKey, "base64url").length !== 32) return null;
    if (Buffer.from(publicKey, "base64url").length !== 65) return null;
  } catch {
    return null;
  }
  return { publicKey, privateKey, subject };
}

function b64u(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

/** Build the P-256 signing key from the raw 32-byte VAPID private scalar. */
function vapidSigningKey(privateKeyB64u: string): KeyObject {
  const d = Buffer.from(privateKeyB64u, "base64url");
  const ecdh = createECDH("prime256v1");
  ecdh.setPrivateKey(d);
  const pub = ecdh.getPublicKey(); // 65-byte uncompressed point
  return createPrivateKey({
    key: {
      kty: "EC",
      crv: "P-256",
      x: pub.subarray(1, 33).toString("base64url"),
      y: pub.subarray(33, 65).toString("base64url"),
      d: privateKeyB64u,
    },
    format: "jwk",
  });
}

/** RFC 8292 VAPID JWT for one push-service origin. */
function vapidJwt(endpoint: string, subject: string, key: KeyObject): string {
  const aud = new URL(endpoint).origin;
  const header = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const payload = b64u(
    JSON.stringify({
      aud,
      exp: Math.floor(Date.now() / 1000) + 12 * 3600,
      sub: subject,
    }),
  );
  const data = `${header}.${payload}`;
  const signature = sign("sha256", Buffer.from(data), {
    key,
    dsaEncoding: "ieee-p1363",
  });
  return `${data}.${signature.toString("base64url")}`;
}

/**
 * RFC 8291 aes128gcm encryption of one push payload.
 * Returns the full request body: salt || rs || idlen || as_public || ciphertext.
 */
export function encryptPushPayload(
  payload: Buffer,
  p256dhB64u: string,
  authB64u: string,
): Buffer {
  const uaPublic = Buffer.from(p256dhB64u, "base64url");
  const authSecret = Buffer.from(authB64u, "base64url");
  if (uaPublic.length !== 65) throw new Error("invalid p256dh key");
  if (authSecret.length !== 16) throw new Error("invalid auth secret");

  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey(); // 65-byte uncompressed point
  const sharedSecret = ecdh.computeSecret(uaPublic);

  // IKM = HKDF(salt=auth_secret, ikm=shared_secret, info="WebPush: info\0"||ua||as)
  const ikm = Buffer.from(
    hkdfSync(
      "sha256",
      sharedSecret,
      authSecret,
      Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]),
      32,
    ),
  );

  const salt = randomBytes(16);
  const cek = Buffer.from(
    hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16),
  );
  const nonce = Buffer.from(
    hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12),
  );

  // Last-record delimiter 0x02 (RFC 8188).
  const plaintext = Buffer.concat([payload, Buffer.from([0x02])]);
  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);

  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096, 0);
  const idLength = Buffer.from([asPublic.length]);

  return Buffer.concat([salt, recordSize, idLength, asPublic, ciphertext]);
}

export interface WebPushSendInput {
  endpoint: string;
  p256dh: string;
  auth: string;
  payload: string;
  ttlSeconds?: number;
}

/** Send one encrypted Web Push message. Throws on any non-2xx response. */
export async function sendWebPush(
  config: WebPushConfig,
  input: WebPushSendInput,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const key = vapidSigningKey(config.privateKey);
  const jwt = vapidJwt(input.endpoint, config.subject, key);
  const body = encryptPushPayload(Buffer.from(input.payload, "utf8"), input.p256dh, input.auth);

  const res = await fetchImpl(input.endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/octet-stream",
      "content-encoding": "aes128gcm",
      ttl: String(input.ttlSeconds ?? 86400),
      urgency: "normal",
      authorization: `vapid t=${jwt}, k=${config.publicKey}`,
    },
    body: new Uint8Array(body),
  });

  if (res.status === 404 || res.status === 410) {
    throw new PushSubscriptionGoneError();
  }
  if (!res.ok) {
    throw new Error(`push service responded ${res.status}`);
  }
}
