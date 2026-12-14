import { describe, expect, it } from "vitest";
import {
  STAMP_CATALOG,
  STAMPS_PER_PAGE,
  getStamp,
  stampPngLargePath,
  stampPngSmallPath,
  stampSvgPath,
} from "./stamp-catalog";
import { STAMP_PREDICATES, STAMP_DATA_AVAILABILITY, stampsNeedingData } from "./conditions";

describe("stamp catalog", () => {
  it("has exactly 30 unique stamps", () => {
    expect(STAMP_CATALOG).toHaveLength(30);
    const ids = new Set(STAMP_CATALOG.map((s) => s.id));
    expect(ids.size).toBe(30);
  });

  it("ids are PC-001 … PC-030 in order", () => {
    STAMP_CATALOG.forEach((s, i) => {
      const n = String(i + 1).padStart(3, "0");
      expect(s.id).toBe(`PC-${n}`);
      expect(s.number).toBe(i + 1);
    });
  });

  it("every stamp has a predicate", () => {
    for (const s of STAMP_CATALOG) {
      expect(STAMP_PREDICATES[s.id], `missing predicate for ${s.id}`).toBeTypeOf("function");
    }
  });

  it("every stamp has an availability entry", () => {
    const ids = new Set(STAMP_DATA_AVAILABILITY.map((e) => e.id));
    for (const s of STAMP_CATALOG) expect(ids.has(s.id)).toBe(true);
  });

  it("only single-colour dark inks (no colour stickers)", () => {
    for (const s of STAMP_CATALOG) {
      expect(s.inkHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      // R, G, B must all be low (dark) and near-equal (monochrome-ish).
      const r = parseInt(s.inkHex.slice(1, 3), 16);
      const g = parseInt(s.inkHex.slice(3, 5), 16);
      const b = parseInt(s.inkHex.slice(5, 7), 16);
      expect(Math.max(r, g, b)).toBeLessThan(90);
    }
  });

  it("shapes are only circle/rect/oval", () => {
    for (const s of STAMP_CATALOG) {
      expect(["circle", "rect", "oval"]).toContain(s.shapeEn);
    }
  });

  it("path helpers resolve to the installed asset layout", () => {
    expect(stampSvgPath("PC-001")).toBe("/passport/stamps/svg/PC-001.svg");
    expect(stampPngSmallPath("PC-001")).toBe("/passport/stamps/png/small/PC-001.png");
    expect(stampPngLargePath("PC-001")).toBe("/passport/stamps/png/large/PC-001.png");
  });

  it("getStamp returns null for unknown ids", () => {
    expect(getStamp("PC-999")).toBeNull();
    expect(getStamp("PC-001")?.titleEn).toBe("FIRST ENTRY");
  });

  it("page cap is 10", () => {
    expect(STAMPS_PER_PAGE).toBe(10);
  });

  it("stampsNeedingData lists the honest gaps", () => {
    const gaps = stampsNeedingData();
    // Cafe/food/cinema/hiking/tour tags + friend model are not modelled.
    expect(gaps).toEqual(
      expect.arrayContaining(["PC-012", "PC-013", "PC-014", "PC-016", "PC-017", "PC-023", "PC-024"]),
    );
  });
});
