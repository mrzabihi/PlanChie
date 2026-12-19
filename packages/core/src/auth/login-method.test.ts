import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hmac } from "./crypto";
import {
  devCreateUser,
  devFindUserByIdentifier,
  devGetUser,
  devResetUserStore,
} from "./dev-store";
import { devListNotifications, devResetNotifications } from "../notification/dev-store";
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
});

afterEach(() => {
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
