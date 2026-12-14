import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { requestOtp, verifyOtp } from "./otp.usecase";

/**
 * Dev-mode OTP flow (no database). Locks the owner's requirement — login and
 * signup work with the fixed code `40505` — and, critically, that a WRONG code
 * is rejected. A regression here would let anyone log in with any digits.
 */
describe("dev OTP flow", () => {
  const saved = {
    nodeEnv: process.env.NODE_ENV,
    authDevMode: process.env.AUTH_DEV_MODE,
    devOtp: process.env.DEV_OTP_CODE,
  };

  beforeEach(() => {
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

  it("accepts the default 40505 and creates a user", async () => {
    const identifier = `+98912${Math.floor(1_000_000 + Math.random() * 8_999_999)}`;
    await requestOtp({ identifier, channel: "sms" });
    const result = await verifyOtp({ identifier, otp: "40505" });
    expect(result.userId).toBeTruthy();
    expect(result.isNewUser).toBe(true);
  });

  it("rejects a wrong code", async () => {
    const identifier = `+98913${Math.floor(1_000_000 + Math.random() * 8_999_999)}`;
    await requestOtp({ identifier, channel: "sms" });
    await expect(verifyOtp({ identifier, otp: "99999" })).rejects.toThrow();
  });

  it("rejects a wrong 6-digit code", async () => {
    const identifier = `+98914${Math.floor(1_000_000 + Math.random() * 8_999_999)}`;
    await requestOtp({ identifier, channel: "sms" });
    await expect(verifyOtp({ identifier, otp: "123456" })).rejects.toThrow();
  });

  it("accepts a configured DEV_OTP_CODE override", async () => {
    process.env.DEV_OTP_CODE = "123456";
    const identifier = `+98915${Math.floor(1_000_000 + Math.random() * 8_999_999)}`;
    await requestOtp({ identifier, channel: "sms" });
    const result = await verifyOtp({ identifier, otp: "123456" });
    expect(result.userId).toBeTruthy();
  });
});
