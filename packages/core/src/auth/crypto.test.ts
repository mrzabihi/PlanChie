import { describe, expect, it } from "vitest";
import { generateOtp, generateToken, hmacOtp, safeEqualHex, sha256 } from "./crypto";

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

  it("hmacOtp is deterministic, hex, and bound to the identifier", () => {
    const idA = sha256("phone-a");
    const idB = sha256("phone-b");
    const h = hmacOtp("405405", idA);
    expect(h).toBe(hmacOtp("405405", idA));
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    // Same code, different identifier → different hash (no cross-replay).
    expect(hmacOtp("405405", idB)).not.toBe(h);
    // Different code, same identifier → different hash.
    expect(hmacOtp("123456", idA)).not.toBe(h);
  });

  it("hmacOtp does not equal a plain sha256 of the inputs", () => {
    const id = sha256("phone-a");
    expect(hmacOtp("405405", id)).not.toBe(sha256("405405" + id));
  });
});
