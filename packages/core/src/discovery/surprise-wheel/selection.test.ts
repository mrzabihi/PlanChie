import { describe, it, expect } from "vitest";
import {
  conditionalProbabilities,
  drawType,
  effectiveTypeWeights,
  excludePrevious,
  itemWeight,
  pickWeighted,
  secureRandomInt,
  TYPE_SCALE,
} from "./selection";
import { DEFAULT_TYPE_SHARES } from "./policy";

describe("itemWeight", () => {
  it("gives 60/20/20 for multipliers 3,1,1", () => {
    const a = itemWeight({ id: "a", priority: 3, interestMatch: false });
    const b = itemWeight({ id: "b", priority: 1, interestMatch: false });
    const c = itemWeight({ id: "c", priority: 1, interestMatch: false });
    expect([a, b, c]).toEqual([300, 100, 100]);
    const probs = conditionalProbabilities([
      { id: "a", weight: a },
      { id: "b", weight: b },
      { id: "c", weight: c },
    ]);
    expect(probs.map((p) => p.probability)).toEqual([0.6, 0.2, 0.2]);
  });

  it("applies the 1.5× interest multiplier", () => {
    expect(itemWeight({ id: "x", priority: 1, interestMatch: true })).toBe(150);
    expect(itemWeight({ id: "x", priority: 2, interestMatch: true })).toBe(300);
  });

  it("returns 0 for a zero priority (removed for this spin)", () => {
    expect(itemWeight({ id: "x", priority: 0, interestMatch: false })).toBe(0);
  });
});

describe("pickWeighted — deterministic boundaries (T03)", () => {
  // Directive T03: weights 3,1,1 → draws 0,2,3,4 map to A,A,B,C.
  const items = [
    { id: "A", weight: 3 },
    { id: "B", weight: 1 },
    { id: "C", weight: 1 },
  ];

  it("maps draws 0,2,3,4 to A,A,B,C", () => {
    const pick = (draw: number) => pickWeighted(items, () => draw)?.id;
    expect(pick(0)).toBe("A");
    expect(pick(2)).toBe("A");
    expect(pick(3)).toBe("B");
    expect(pick(4)).toBe("C");
  });

  it("returns null when every weight is zero", () => {
    expect(pickWeighted([{ id: "a", weight: 0 }], () => 0)).toBeNull();
  });

  it("returns null for an empty list", () => {
    expect(pickWeighted([], () => 0)).toBeNull();
  });
});

describe("secureRandomInt", () => {
  it("stays within [0, maxExclusive)", () => {
    for (let i = 0; i < 200; i++) {
      const v = secureRandomInt(7);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(7);
    }
  });

  it("returns 0 for maxExclusive 1", () => {
    expect(secureRandomInt(1)).toBe(0);
  });

  it("throws for a non-positive bound", () => {
    expect(() => secureRandomInt(0)).toThrow();
  });
});

describe("effectiveTypeWeights", () => {
  it("keeps 70/25/5 when all types are available", () => {
    const w = effectiveTypeWeights({
      configured: DEFAULT_TYPE_SHARES,
      planAvailable: true,
      groupAvailable: true,
      giftAvailable: true,
    });
    expect(w).toEqual({ plan: 7000, group: 2500, gift: 500 });
  });

  it("renormalizes 70:25 to 70/95 and 25/95 when gift is unavailable", () => {
    const w = effectiveTypeWeights({
      configured: DEFAULT_TYPE_SHARES,
      planAvailable: true,
      groupAvailable: true,
      giftAvailable: false,
    });
    expect(w.gift).toBe(0);
    expect(w.plan / TYPE_SCALE).toBeCloseTo(70 / 95, 4);
    expect(w.group / TYPE_SCALE).toBeCloseTo(25 / 95, 4);
  });

  it("redistributes a removed content type among content types only (no group → plan 95 + gift 5)", () => {
    const w = effectiveTypeWeights({
      configured: DEFAULT_TYPE_SHARES,
      planAvailable: true,
      groupAvailable: false,
      giftAvailable: true,
    });
    expect(w).toEqual({ plan: 9500, group: 0, gift: 500 });
  });

  it("gives plan 100% when only plan is available", () => {
    const w = effectiveTypeWeights({
      configured: DEFAULT_TYPE_SHARES,
      planAvailable: true,
      groupAvailable: false,
      giftAvailable: false,
    });
    expect(w).toEqual({ plan: 10000, group: 0, gift: 0 });
  });

  it("gives zero weights when nothing is available", () => {
    const w = effectiveTypeWeights({
      configured: DEFAULT_TYPE_SHARES,
      planAvailable: false,
      groupAvailable: false,
      giftAvailable: false,
    });
    expect(w).toEqual({ plan: 0, group: 0, gift: 0 });
  });
});

describe("drawType", () => {
  it("draws the type by cumulative weight", () => {
    const w = { plan: 7000, group: 2500, gift: 500 };
    expect(drawType(w, () => 0)).toBe("plan");
    expect(drawType(w, () => 6999)).toBe("plan");
    expect(drawType(w, () => 7000)).toBe("group");
    expect(drawType(w, () => 9499)).toBe("group");
    expect(drawType(w, () => 9500)).toBe("gift");
    expect(drawType(w, () => 9999)).toBe("gift");
  });

  it("returns null when all weights are zero", () => {
    expect(drawType({ plan: 0, group: 0, gift: 0 }, () => 0)).toBeNull();
  });
});

describe("excludePrevious", () => {
  it("excludes the previous id when ≥2 options exist", () => {
    const r = excludePrevious([{ id: "a" }, { id: "b" }], "a");
    expect(r.pool.map((p) => p.id)).toEqual(["b"]);
    expect(r.repeated).toBe(false);
  });

  it("allows a repeat with a single option and declares it", () => {
    const r = excludePrevious([{ id: "a" }], "a");
    expect(r.pool.map((p) => p.id)).toEqual(["a"]);
    expect(r.repeated).toBe(true);
  });

  it("does not exclude when there is no previous id", () => {
    const r = excludePrevious([{ id: "a" }, { id: "b" }], null);
    expect(r.pool).toHaveLength(2);
    expect(r.repeated).toBe(false);
  });
});
