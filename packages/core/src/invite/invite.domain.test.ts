import { describe, expect, it } from "vitest";
import { Invite, newInviteId } from "./invite.entity";
import type { InviteProps } from "./invite.entity";
import { decideReveal, isUsablePassword, toShell } from "./invite.domain";

function makeInvite(overrides: Partial<InviteProps> = {}): Invite {
  return Invite.fromPersistence({
    id: "abc123invite",
    planId: "plan-1",
    title: "پیک‌نیک شب یلدا",
    teaser: "یه دعوت منتظرته",
    passwordHash: null,
    coverUrl: "https://cdn.example/cover.jpg",
    startAt: 1_800_000_000_000,
    endAt: 1_800_003_600_000,
    locationSummary: "باغ کتاب تهران",
    status: "active",
    expiresAt: null,
    maxUses: null,
    usesCount: 0,
    createdBy: "user-1",
    createdAt: 1_799_000_000_000,
    ...overrides,
  });
}

describe("toShell — shell must never leak private fields", () => {
  it("exposes only lock-state flags + teaser", () => {
    const shell = toShell(makeInvite(), Date.now());
    expect(Object.keys(shell).sort()).toEqual(
      ["cancelled", "exhausted", "expired", "id", "locked", "teaser"].sort(),
    );
  });

  it("never contains the title, cover, time, or location", () => {
    const shell = toShell(makeInvite(), Date.now());
    const serialized = JSON.stringify(shell);
    expect(serialized).not.toContain("پیک‌نیک شب یلدا");
    expect(serialized).not.toContain("cdn.example");
    expect(serialized).not.toContain("باغ کتاب");
    expect(serialized).not.toContain("1800000000000");
  });

  it("reflects locked, cancelled, expired and exhausted independently", () => {
    const locked = toShell(makeInvite({ passwordHash: "scrypt$salt$hash" }), Date.now());
    expect(locked.locked).toBe(true);

    const cancelled = toShell(makeInvite({ status: "cancelled" }), Date.now());
    expect(cancelled.cancelled).toBe(true);

    const now = 1_800_000_000_000;
    const expired = toShell(makeInvite({ expiresAt: now - 1 }), now);
    expect(expired.expired).toBe(true);

    const exhausted = toShell(makeInvite({ maxUses: 3, usesCount: 3 }), Date.now());
    expect(exhausted.exhausted).toBe(true);
  });
});

describe("decideReveal", () => {
  const now = 1_800_000_000_000;

  it("allows an active invite", () => {
    expect(decideReveal(makeInvite(), now)).toEqual({ ok: true });
  });

  it("blocks cancelled, expired, and exhausted invites with a reason", () => {
    expect(decideReveal(makeInvite({ status: "cancelled" }), now)).toEqual({
      ok: false,
      reason: "cancelled",
    });
    expect(decideReveal(makeInvite({ expiresAt: now - 1 }), now)).toEqual({
      ok: false,
      reason: "expired",
    });
    expect(decideReveal(makeInvite({ maxUses: 1, usesCount: 1 }), now)).toEqual({
      ok: false,
      reason: "exhausted",
    });
  });
});

describe("isUsablePassword", () => {
  it("accepts a string of at least 4 chars", () => {
    expect(isUsablePassword("1234")).toBe(true);
    expect(isUsablePassword("abcdef")).toBe(true);
  });

  it("rejects non-strings and short values", () => {
    expect(isUsablePassword(1234)).toBe(false);
    expect(isUsablePassword(null)).toBe(false);
    expect(isUsablePassword(undefined)).toBe(false);
    expect(isUsablePassword("")).toBe(false);
    expect(isUsablePassword("abc")).toBe(false);
  });
});

describe("newInviteId", () => {
  it("returns a URL-safe token of at least 22 chars, no guessable format", () => {
    const a = newInviteId();
    const b = newInviteId();
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(a).not.toEqual(b);
  });
});
