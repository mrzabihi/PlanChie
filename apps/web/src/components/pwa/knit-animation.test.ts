import { describe, expect, it } from "vitest";
import {
  canvasDpr,
  cap,
  characterSize,
  ease,
  KNIT_DURATION_MS,
  KNIT_IMAGE_SRC,
  smoothstep,
} from "./knit-animation";

describe("cap", () => {
  it("clamps below 0 and above 1", () => {
    expect(cap(-5)).toBe(0);
    expect(cap(0)).toBe(0);
    expect(cap(0.5)).toBe(0.5);
    expect(cap(1)).toBe(1);
    expect(cap(3)).toBe(1);
  });
});

describe("smoothstep", () => {
  it("maps 0→0 and 1→1", () => {
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
  });
  it("reaches the midpoint at t=0.5", () => {
    expect(smoothstep(0.5)).toBeCloseTo(0.5, 10);
  });
  it("is monotonic non-decreasing", () => {
    let prev = -Infinity;
    for (let i = 0; i <= 100; i++) {
      const v = smoothstep(i / 100);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
  it("is symmetric about the midpoint", () => {
    expect(smoothstep(0.25) + smoothstep(0.75)).toBeCloseTo(1, 10);
  });
});

describe("ease", () => {
  it("clamps outside the window", () => {
    expect(ease(-10, 2, 4)).toBe(0);
    expect(ease(99, 2, 4)).toBe(1);
  });
  it("equals smoothstep over the normalised window", () => {
    for (let i = 0; i <= 10; i++) {
      const t = 2 + (i / 10) * 2;
      expect(ease(t, 2, 4)).toBeCloseTo(smoothstep((t - 2) / 2), 10);
    }
  });
});

describe("characterSize", () => {
  it("is the min of width×0.68, height×0.412 and 365", () => {
    expect(characterSize(800, 800)).toBe(800 * 0.412);
    expect(characterSize(400, 1200)).toBe(400 * 0.68);
    expect(characterSize(1200, 1200)).toBe(365);
  });
  it("scales down for a small phone", () => {
    const u = characterSize(360, 640);
    expect(u).toBeLessThanOrEqual(365);
    expect(u).toBeGreaterThan(0);
  });
});

describe("canvasDpr", () => {
  it("never exceeds 2.5", () => {
    expect(canvasDpr(400, 800)).toBeLessThanOrEqual(2.5);
  });
  it("caps by the 2600/max(w,h) budget for very large surfaces", () => {
    const dpr = canvasDpr(4000, 4000);
    expect(dpr).toBeLessThanOrEqual(2600 / 4000);
  });
  it("stays at a sane minimum for huge surfaces", () => {
    expect(canvasDpr(10000, 10000)).toBeGreaterThan(0);
  });
});

describe("splash constants", () => {
  it("runs for 5000 ms", () => {
    expect(KNIT_DURATION_MS).toBe(5000);
  });
  it("points at the extracted knitted-pin asset", () => {
    expect(KNIT_IMAGE_SRC).toMatch(/^\/brand\/splash\/knit-v2-[0-9a-f]+\.webp$/);
  });
});
