import { describe, it, expect } from "vitest";
import { computeCropRect, CROP_MAX_ZOOM, CROP_MIN_ZOOM, CROP_OUTPUT_SIZE } from "./avatar-crop";

describe("computeCropRect (PR05)", () => {
  it("at zoom 1 takes the largest centred square of a landscape image", () => {
    expect(computeCropRect(1600, 900, 1, 0, 0)).toEqual({ sx: 350, sy: 0, sw: 900, sh: 900 });
  });

  it("at zoom 1 takes the largest centred square of a portrait image", () => {
    expect(computeCropRect(600, 1200, 1, 0, 0)).toEqual({ sx: 0, sy: 300, sw: 600, sh: 600 });
  });

  it("zooming in shrinks the square and keeps it inside the image", () => {
    const r = computeCropRect(1600, 900, 2, 0, 0);
    expect(r.sw).toBe(450);
    expect(r.sh).toBe(450);
    expect(r.sx).toBeGreaterThanOrEqual(0);
    expect(r.sx + r.sw).toBeLessThanOrEqual(1600);
    expect(r.sy + r.sh).toBeLessThanOrEqual(900);
  });

  it("clamps zoom to [1, 3] and pan offsets to [-1, 1]", () => {
    expect(computeCropRect(1000, 1000, 0, 0, 0).sw).toBe(1000);
    expect(computeCropRect(1000, 1000, 99, 0, 0).sw).toBe(Math.round(1000 / CROP_MAX_ZOOM));
    expect(computeCropRect(1000, 1000, CROP_MIN_ZOOM, 5, -5)).toEqual({ sx: 0, sy: 0, sw: 1000, sh: 1000 });
  });

  it("panning to the edges reaches the image border without leaving it", () => {
    const right = computeCropRect(1600, 900, 2, 1, 0);
    expect(right.sx + right.sw).toBe(1600);
    const left = computeCropRect(1600, 900, 2, -1, 0);
    expect(left.sx).toBe(0);
  });

  it("never returns a zero-sized or non-finite rectangle", () => {
    const r = computeCropRect(0, 0, Number.NaN, Number.NaN, Number.NaN);
    expect(r.sw).toBeGreaterThanOrEqual(1);
    expect(r.sh).toBeGreaterThanOrEqual(1);
    expect(Number.isFinite(r.sx)).toBe(true);
    expect(Number.isFinite(r.sy)).toBe(true);
  });

  it("output is a fixed square size", () => {
    expect(CROP_OUTPUT_SIZE).toBe(512);
  });
});
