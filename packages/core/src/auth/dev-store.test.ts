import { describe, expect, it } from "vitest";
import { rateLimitAllow } from "./dev-store";

describe("rateLimitAllow", () => {
  it("allows up to the limit then blocks within the window", () => {
    const key = `test:${Math.random()}`;
    for (let i = 0; i < 3; i++) {
      expect(rateLimitAllow(key, 3, 60_000)).toBe(true);
    }
    expect(rateLimitAllow(key, 3, 60_000)).toBe(false);
  });

  it("scopes limits per key", () => {
    const a = `test:a:${Math.random()}`;
    const b = `test:b:${Math.random()}`;
    expect(rateLimitAllow(a, 1, 60_000)).toBe(true);
    expect(rateLimitAllow(a, 1, 60_000)).toBe(false);
    // A different key is unaffected.
    expect(rateLimitAllow(b, 1, 60_000)).toBe(true);
  });

  it("frees up after the window elapses", async () => {
    const key = `test:window:${Math.random()}`;
    expect(rateLimitAllow(key, 1, 20)).toBe(true);
    expect(rateLimitAllow(key, 1, 20)).toBe(false);
    await new Promise((r) => setTimeout(r, 30));
    expect(rateLimitAllow(key, 1, 20)).toBe(true);
  });
});
