import { describe, it, expect, afterEach } from "vitest";
import { isDevNoDbMode, assertNoDevAuthInProduction } from "./dev-mode";

const KEYS = ["NODE_ENV", "AUTH_DEV_MODE", "DEV_OTP_CODE", "OTP_PEPPER", "OTP_SECRET"] as const;

function snapshot() {
  return Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
}

function restore(prev: Record<string, string | undefined>) {
  for (const k of KEYS) {
    if (prev[k] === undefined) delete process.env[k];
    else process.env[k] = prev[k];
  }
}

let saved = snapshot();
afterEach(() => {
  restore(saved);
  saved = snapshot();
});

describe("isDevNoDbMode", () => {
  it("is false in production even when the flag is set", () => {
    process.env.NODE_ENV = "production";
    process.env.AUTH_DEV_MODE = "1";
    expect(isDevNoDbMode()).toBe(false);
  });

  it("is false in development when not opted in", () => {
    process.env.NODE_ENV = "development";
    delete process.env.AUTH_DEV_MODE;
    expect(isDevNoDbMode()).toBe(false);
  });

  it("is true only with an explicit dev opt-in", () => {
    process.env.NODE_ENV = "development";
    process.env.AUTH_DEV_MODE = "1";
    expect(isDevNoDbMode()).toBe(true);
  });
});

describe("assertNoDevAuthInProduction", () => {
  it("throws when AUTH_DEV_MODE is set in production", () => {
    process.env.NODE_ENV = "production";
    process.env.AUTH_DEV_MODE = "1";
    delete process.env.DEV_OTP_CODE;
    process.env.OTP_PEPPER = "real-pepper";
    delete process.env.OTP_SECRET;
    expect(() => assertNoDevAuthInProduction()).toThrow(/AUTH_DEV_MODE/);
  });

  it("throws when DEV_OTP_CODE is set in production", () => {
    process.env.NODE_ENV = "production";
    delete process.env.AUTH_DEV_MODE;
    process.env.DEV_OTP_CODE = "123456";
    process.env.OTP_PEPPER = "real-pepper";
    delete process.env.OTP_SECRET;
    expect(() => assertNoDevAuthInProduction()).toThrow(/DEV_OTP_CODE/);
  });

  it("throws when OTP_PEPPER is missing in production (fail closed)", () => {
    process.env.NODE_ENV = "production";
    delete process.env.AUTH_DEV_MODE;
    delete process.env.DEV_OTP_CODE;
    delete process.env.OTP_PEPPER;
    delete process.env.OTP_SECRET;
    expect(() => assertNoDevAuthInProduction()).toThrow(/OTP_PEPPER/);
  });

  it("throws when OTP_PEPPER is a placeholder in production", () => {
    process.env.NODE_ENV = "production";
    delete process.env.AUTH_DEV_MODE;
    delete process.env.DEV_OTP_CODE;
    process.env.OTP_PEPPER = "dev-pepper-change-me";
    delete process.env.OTP_SECRET;
    expect(() => assertNoDevAuthInProduction()).toThrow(/OTP_PEPPER/);
  });

  it("is a no-op in development", () => {
    process.env.NODE_ENV = "development";
    process.env.AUTH_DEV_MODE = "1";
    process.env.DEV_OTP_CODE = "123456";
    expect(() => assertNoDevAuthInProduction()).not.toThrow();
  });
});
