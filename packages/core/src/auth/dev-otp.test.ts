import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DEV_OTP_DEFAULT,
  devOtpCode,
  devOtpCodes,
  devOtpLength,
  isDevAuthMode,
} from "./dev-store";

/**
 * The dev OTP is a local-only fixture. These tests lock the contract the owner
 * asked for: in dev mode the default code is `405405` (6 digits, same length as
 * production) and the client input is always 6 cells.
 */
describe("dev OTP code", () => {
  const saved = {
    nodeEnv: process.env.NODE_ENV,
    authDevMode: process.env.AUTH_DEV_MODE,
    devOtp: process.env.DEV_OTP_CODE,
  };

  beforeEach(() => {
    // Vitest runs with NODE_ENV=test; isDevAuthMode only checks !== "production".
    process.env.AUTH_DEV_MODE = "1";
    delete process.env.DEV_OTP_CODE;
  });

  afterEach(() => {
    process.env.NODE_ENV = saved.nodeEnv;
    if (saved.authDevMode === undefined) delete process.env.AUTH_DEV_MODE;
    else process.env.AUTH_DEV_MODE = saved.authDevMode;
    if (saved.devOtp === undefined) delete process.env.DEV_OTP_CODE;
    else process.env.DEV_OTP_CODE = saved.devOtp;
  });

  it("defaults to 405405 when DEV_OTP_CODE is unset", () => {
    expect(DEV_OTP_DEFAULT).toBe("405405");
    expect(devOtpCode()).toBe("405405");
    expect(devOtpCodes()).toEqual(["405405"]);
    expect(devOtpLength()).toBe(6);
  });

  it("accepts both the default and a configured override", () => {
    process.env.DEV_OTP_CODE = "123456";
    expect(devOtpCode()).toBe("123456");
    // The fixed default is always accepted so local login works even with a
    // stale DEV_OTP_CODE in .env.local; the override stays valid for e2e.
    expect(devOtpCodes().sort()).toEqual(["123456", "405405"]);
    expect(devOtpLength()).toBe(6);
  });

  it("falls back to the default when DEV_OTP_CODE is malformed", () => {
    process.env.DEV_OTP_CODE = "abc";
    expect(devOtpCode()).toBe(DEV_OTP_DEFAULT);
    expect(devOtpCodes()).toEqual(["405405"]);
  });

  it("ignores a non-6-digit DEV_OTP_CODE", () => {
    process.env.DEV_OTP_CODE = "40505";
    expect(devOtpCode()).toBe(DEV_OTP_DEFAULT);
    expect(devOtpCodes()).toEqual(["405405"]);
  });

  it("returns no dev code outside dev mode", () => {
    process.env.AUTH_DEV_MODE = "0";
    expect(isDevAuthMode()).toBe(false);
    expect(devOtpCode()).toBeNull();
    expect(devOtpCodes()).toEqual([]);
    expect(devOtpLength()).toBe(6);
  });

  it("never exposes a dev code in production", () => {
    process.env.NODE_ENV = "production";
    process.env.AUTH_DEV_MODE = "1";
    expect(isDevAuthMode()).toBe(false);
    expect(devOtpCode()).toBeNull();
    expect(devOtpCodes()).toEqual([]);
  });
});
