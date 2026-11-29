import { describe, expect, it } from "vitest";
import { generateOtp, generateToken, safeEqualHex, sha256 } from "./crypto";

describe("crypto helpers", () => {
  it("generates a 6-digit OTP", () => {
    for (let i = 0; i < 50; i++) {
      const otp = generateOtp();
      expect(otp).toMatch(/^\d{6}$/);
    }
  });

  it("generates unique high-entropy tokens", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThan(20);
  });

  it("sha256 is deterministic and hex", () => {
    expect(sha256("x")).toBe(sha256("x"));
    expect(sha256("x")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("safeEqualHex compares correctly", () => {
    const h = sha256("secret");
    expect(safeEqualHex(h, h)).toBe(true);
    expect(safeEqualHex(h, sha256("other"))).toBe(false);
    expect(safeEqualHex(h, "short")).toBe(false);
  });
});
