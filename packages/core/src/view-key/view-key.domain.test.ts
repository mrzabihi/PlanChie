import { describe, it, expect } from "vitest";
import { ViewKey, type ViewKeyProps } from "./view-key.entity";
import { tryConsumeViewKey, isSixDigitCode } from "./view-key.domain";

const now = new Date("2026-12-06T18:00:00+03:30");

function key(overrides: Partial<ViewKeyProps> = {}): ViewKey {
  return ViewKey.fromPersistence({
    id: "vk1",
    planId: "p1",
    keyHash: "hash",
    salt: "salt",
    maxUses: 3,
    usesCount: 0,
    expiresAt: null,
    revokedAt: null,
    ...overrides,
  });
}

describe("ViewKey entity", () => {
  it("revoked / expired", () => {
    expect(key({ revokedAt: now }).isRevoked()).toBe(true);
    expect(key({ expiresAt: new Date("2026-12-06T17:00:00+03:30") }).isExpired(now)).toBe(true);
    expect(key({ expiresAt: new Date("2026-12-06T19:00:00+03:30") }).isExpired(now)).toBe(false);
  });

  it("remainingUses is null when unlimited, else max-uses", () => {
    expect(key({ maxUses: null, usesCount: 5 }).remainingUses()).toBeNull();
    expect(key({ maxUses: 3, usesCount: 1 }).remainingUses()).toBe(2);
    expect(key({ maxUses: 3, usesCount: 3 }).remainingUses()).toBe(0);
  });

  it("canConsume respects all guards", () => {
    expect(key({ maxUses: 3, usesCount: 2 }).canConsume(now)).toBe(true);
    expect(key({ maxUses: 3, usesCount: 3 }).canConsume(now)).toBe(false);
    expect(key({ revokedAt: now }).canConsume(now)).toBe(false);
    expect(key({ expiresAt: new Date("2026-12-06T17:00:00+03:30") }).canConsume(now)).toBe(false);
  });
});

describe("tryConsumeViewKey", () => {
  it("consumes a use on success", () => {
    expect(tryConsumeViewKey(key({ maxUses: 3, usesCount: 1 }), now)).toEqual({
      ok: true,
      usesCount: 2,
    });
  });

  it("rejects exhausted", () => {
    expect(tryConsumeViewKey(key({ maxUses: 1, usesCount: 1 }), now)).toEqual({
      ok: false,
      reason: "exhausted",
    });
  });

  it("rejects revoked and expired", () => {
    expect(tryConsumeViewKey(key({ revokedAt: now }), now)).toEqual({
      ok: false,
      reason: "revoked",
    });
    expect(tryConsumeViewKey(key({ expiresAt: now }), now)).toEqual({
      ok: false,
      reason: "expired",
    });
  });
});

describe("isSixDigitCode", () => {
  it("accepts exactly six digits", () => {
    expect(isSixDigitCode("123456")).toBe(true);
    expect(isSixDigitCode("000000")).toBe(true);
    expect(isSixDigitCode("12345")).toBe(false);
    expect(isSixDigitCode("1234567")).toBe(false);
    expect(isSixDigitCode("abcdef")).toBe(false);
    expect(isSixDigitCode(123456)).toBe(false);
  });
});
