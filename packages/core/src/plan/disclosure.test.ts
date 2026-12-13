import { describe, expect, it } from "vitest";
import { isRevealedNow, revealInstant } from "./disclosure";

const START = new Date("2026-12-20T17:00:00.000Z"); // 20:30 Tehran

describe("isRevealedNow", () => {
  it("reveals once a set revealAt has passed", () => {
    const revealAt = new Date("2026-12-20T16:00:00.000Z");
    expect(isRevealedNow({ revealAt, startsAt: START, now: new Date("2026-12-20T16:30:00.000Z") })).toBe(
      true,
    );
  });

  it("hides before a set revealAt", () => {
    const revealAt = new Date("2026-12-20T16:00:00.000Z");
    expect(isRevealedNow({ revealAt, startsAt: START, now: new Date("2026-12-20T15:59:00.000Z") })).toBe(
      false,
    );
  });

  it("falls back to startsAt when revealAt is null", () => {
    expect(isRevealedNow({ revealAt: null, startsAt: START, now: new Date("2026-12-20T16:59:00.000Z") })).toBe(
      false,
    );
    expect(isRevealedNow({ revealAt: null, startsAt: START, now: new Date("2026-12-20T17:00:00.000Z") })).toBe(
      true,
    );
  });

  it("fails closed when there is no anchor at all", () => {
    expect(isRevealedNow({ revealAt: null, startsAt: null, now: new Date() })).toBe(false);
  });

  it("a set revealAt wins over startsAt", () => {
    const revealAt = new Date("2026-12-20T18:00:00.000Z"); // after start
    expect(isRevealedNow({ revealAt, startsAt: START, now: new Date("2026-12-20T17:30:00.000Z") })).toBe(
      false,
    );
  });
});

describe("revealInstant", () => {
  it("returns the revealAt when set", () => {
    const revealAt = new Date("2026-12-20T16:00:00.000Z");
    expect(revealInstant({ revealAt, startsAt: START })).toBe(revealAt);
  });

  it("falls back to startsAt", () => {
    expect(revealInstant({ revealAt: null, startsAt: START })).toBe(START);
  });

  it("returns null when neither is set", () => {
    expect(revealInstant({ revealAt: null, startsAt: null })).toBeNull();
  });
});
