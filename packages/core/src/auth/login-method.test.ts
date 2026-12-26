import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hmac } from "./crypto";
import {
  devCreateUser,
  devFindUserByIdentifier,
  devGetUser,
  devResetUserStore,
} from "./dev-store";
import { devListNotifications, devResetNotifications } from "../notification/dev-store";
import { devListSentSms, devResetSentSms } from "./sms-adapter";
import { devListSentEmail, devResetSentEmail } from "./email-adapter";
import { encryptPhone } from "./phone-encryption";
import {
  maskLoginIdentifier,
  normalizeLoginIdentifier,
} from "./login-method";
import {
  confirmLoginMethodChange,
  requestLoginMethodChange,
} from "./login-method.usecase";
import { issueReauthToken } from "./reauth.usecase";

const saved = {
  nodeEnv: process.env.NODE_ENV,
  authDevMode: process.env.AUTH_DEV_MODE,
  devOtp: process.env.DEV_OTP_CODE,
};

function randomPhone(): string {
  const n = Math.floor(1000000 + Math.random() * 8999999);
  return `+98912${n}`;
}

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  delete process.env.DEV_OTP_CODE;
  devResetUserStore();
  devResetNotifications();
  devResetSentSms();
  devResetSentEmail();
});

afterEach(() => {
  delete process.env.PHONE_ENC_KEY;
  process.env.NODE_ENV = saved.nodeEnv;
  if (saved.authDevMode === undefined) delete process.env.AUTH_DEV_MODE;
  else process.env.AUTH_DEV_MODE = saved.authDevMode;
  if (saved.devOtp === undefined) delete process.env.DEV_OTP_CODE;
  else process.env.DEV_OTP_CODE = saved.devOtp;
});

describe("normalizeLoginIdentifier", () => {
  it("normalizes Iranian phone formats to E.164", () => {
    expect(normalizeLoginIdentifier("09121234567")).toEqual({
      kind: "phone",
      canonical: "+989121234567",
    });
    expect(normalizeLoginIdentifier("9121234567")).toEqual({
      kind: "phone",
      canonical: "+989121234567",
    });
    expect(normalizeLoginIdentifier("+98 912 123 4567")).toEqual({
      kind: "phone",
      canonical: "+989121234567",
    });
    expect(normalizeLoginIdentifier("00989121234567")).toEqual({
      kind: "phone",
      canonical: "+989121234567",
    });
  });

  it("normalizes emails to lowercase and rejects invalid values", () => {
    expect(normalizeLoginIdentifier("  Ali@Example.COM ")).toEqual({
      kind: "email",
      canonical: "ali@example.com",
    });
    expect(normalizeLoginIdentifier("not-an-email@")).toBeNull();
    expect(normalizeLoginIdentifier("")).toBeNull();
    expect(normalizeLoginIdentifier("123")).toBeNull();
  });

  it("masks identifiers for alerts", () => {
    expect(maskLoginIdentifier({ kind: "phone", canonical: "+989121234567" })).toBe(
      "+989 ••• 4567",
    );
    expect(maskLoginIdentifier({ kind: "email", canonical: "ali@example.com" })).toBe(
      "a•••@example.com",
    );
  });
});

describe("login-method change (ST05)", () => {
  it("changes the identifier only after both proofs and alerts the account", async () => {
    const oldPhone = randomPhone();
    const newPhone = randomPhone();
    const user = devCreateUser({ identifierHash: hmac(oldPhone), isEmail: false });
    const proof = issueReauthToken(user.id);

    const requested = await requestLoginMethodChange(user.id, {
      newIdentifier: newPhone,
      freshAuthProof: proof,
    });
    expect(requested.ok).toBe(true);
    expect(requested.channel).toBe("sms");

    // No mutation before the destination code is confirmed.
    expect(devFindUserByIdentifier(hmac(oldPhone))?.id).toBe(user.id);
    expect(devFindUserByIdentifier(hmac(newPhone))).toBeNull();

    const confirmed = await confirmLoginMethodChange(user.id, {
      newIdentifier: newPhone,
      otp: "405405",
      freshAuthProof: proof,
    });
    expect(confirmed.ok).toBe(true);

    // Identifier rebound: new resolves to the user, old no longer does.
    expect(devFindUserByIdentifier(hmac(newPhone))?.id).toBe(user.id);
    expect(devFindUserByIdentifier(hmac(oldPhone))).toBeNull();
    expect(devGetUser(user.id)?.phoneHash).toBe(hmac(newPhone));

    // Security alert recorded for the account.
    const alerts = devListNotifications(user.id);
    expect(alerts.some((n) => n.kind === "system" && n.title.includes("راه ورود"))).toBe(true);
  });

  it("alerts the PREVIOUS phone path after the rebind (ST05 gap 2)", async () => {
    const oldPhone = randomPhone();
    const newPhone = randomPhone();
    // A 32-byte key enables phone encryption-at-rest for this test.
    process.env.PHONE_ENC_KEY = Buffer.alloc(32, 7).toString("base64");
    const user = devCreateUser({
      identifierHash: hmac(oldPhone),
      isEmail: false,
      phoneEnc: encryptPhone(oldPhone),
    });
    const proof = issueReauthToken(user.id);

    await requestLoginMethodChange(user.id, { newIdentifier: newPhone, freshAuthProof: proof });
    devResetSentSms(); // drop the destination OTP send; keep only the alert
    const confirmed = await confirmLoginMethodChange(user.id, {
      newIdentifier: newPhone,
      otp: "405405",
      freshAuthProof: proof,
    });
    expect(confirmed.ok).toBe(true);

    // The alert reached the OLD number (no code attached), not the new one.
    const sent = devListSentSms();
    expect(sent.some((m) => m.to === oldPhone && !m.hasCode)).toBe(true);
    expect(sent.some((m) => m.to === newPhone)).toBe(false);
    // The new phone is stored encrypted for a future change.
    expect(devGetUser(user.id)?.phoneEnc).not.toBeNull();
  });

  it("alerts the PREVIOUS email path after the rebind (ST05 gap 2)", async () => {
    const oldEmail = `old-${Math.random().toString(36).slice(2)}@example.com`;
    const newEmail = `new-${Math.random().toString(36).slice(2)}@example.com`;
    const user = devCreateUser({ identifierHash: oldEmail, isEmail: true });
    const proof = issueReauthToken(user.id);

    await requestLoginMethodChange(user.id, { newIdentifier: newEmail, freshAuthProof: proof });
    devResetSentEmail();
    const confirmed = await confirmLoginMethodChange(user.id, {
      newIdentifier: newEmail,
      otp: "405405",
      freshAuthProof: proof,
    });
    expect(confirmed.ok).toBe(true);

    const sent = devListSentEmail();
    expect(sent.some((m) => m.to === oldEmail && !m.hasCode)).toBe(true);
  });

  it("rejects a consumed code on replay", async () => {
    const oldPhone = randomPhone();
    const newPhone = randomPhone();
    const user = devCreateUser({ identifierHash: hmac(oldPhone), isEmail: false });
    const proof = issueReauthToken(user.id);

    await requestLoginMethodChange(user.id, { newIdentifier: newPhone, freshAuthProof: proof });
    await confirmLoginMethodChange(user.id, {
      newIdentifier: newPhone,
      otp: "405405",
      freshAuthProof: proof,
    });

    await expect(
      confirmLoginMethodChange(user.id, {
        newIdentifier: newPhone,
        otp: "405405",
        freshAuthProof: proof,
      }),
    ).rejects.toThrow();
  });

  it("rejects a missing or foreign fresh-auth proof", async () => {
    const oldPhone = randomPhone();
    const newPhone = randomPhone();
    const user = devCreateUser({ identifierHash: hmac(oldPhone), isEmail: false });
    const other = devCreateUser({ identifierHash: hmac(randomPhone()), isEmail: false });

    await expect(
      requestLoginMethodChange(user.id, { newIdentifier: newPhone }),
    ).rejects.toThrow();
    await expect(
      requestLoginMethodChange(user.id, {
        newIdentifier: newPhone,
        freshAuthProof: issueReauthToken(other.id),
      }),
    ).rejects.toThrow();
  });

  it("rejects a wrong destination code and does not mutate", async () => {
    const oldPhone = randomPhone();
    const newPhone = randomPhone();
    const user = devCreateUser({ identifierHash: hmac(oldPhone), isEmail: false });
    const proof = issueReauthToken(user.id);

    await requestLoginMethodChange(user.id, { newIdentifier: newPhone, freshAuthProof: proof });
    await expect(
      confirmLoginMethodChange(user.id, {
        newIdentifier: newPhone,
        otp: "000000",
        freshAuthProof: proof,
      }),
    ).rejects.toThrow();

    expect(devFindUserByIdentifier(hmac(oldPhone))?.id).toBe(user.id);
    expect(devFindUserByIdentifier(hmac(newPhone))).toBeNull();
  });

  it("rejects a destination already owned by another account", async () => {
    const oldPhone = randomPhone();
    const takenPhone = randomPhone();
    const user = devCreateUser({ identifierHash: hmac(oldPhone), isEmail: false });
    devCreateUser({ identifierHash: hmac(takenPhone), isEmail: false });
    const proof = issueReauthToken(user.id);

    await expect(
      requestLoginMethodChange(user.id, {
        newIdentifier: takenPhone,
        freshAuthProof: proof,
      }),
    ).rejects.toThrow();
  });

  it("rejects changing to the same identifier", async () => {
    const phone = randomPhone();
    const user = devCreateUser({ identifierHash: hmac(phone), isEmail: false });
    const proof = issueReauthToken(user.id);

    await expect(
      requestLoginMethodChange(user.id, { newIdentifier: phone, freshAuthProof: proof }),
    ).rejects.toThrow();
  });
});
