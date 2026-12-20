import { describe, it, expect } from "vitest";
import {
  IRAN_PROVINCES,
  canonicalCityInProvince,
  citiesOfProvince,
  findProvince,
  isCityInProvince,
  isValidProvince,
  normalizeRegionName,
} from "./iran-regions";

describe("iran-regions — offline province/city catalog (PR06)", () => {
  it("lists all 31 Iranian provinces with at least one city each", () => {
    expect(IRAN_PROVINCES).toHaveLength(31);
    for (const p of IRAN_PROVINCES) {
      expect(p.cities.length).toBeGreaterThan(0);
    }
  });

  it("normalizes Arabic glyphs, ZWNJ and extra spaces", () => {
    expect(normalizeRegionName("  تهران  ")).toBe("تهران");
    expect(normalizeRegionName("کرمانشاه")).toBe("کرمانشاه"); // Arabic kaf/yeh → Persian
    expect(normalizeRegionName("بستان آباد")).toBe(normalizeRegionName("بستان‌آباد"));
  });

  it("finds a province regardless of Arabic-glyph spelling", () => {
    expect(findProvince("تهران")?.name).toBe("تهران");
    expect(findProvince("کرمانشاه")?.name).toBe("کرمانشاه");
    expect(findProvince("آذربایجان شرقی")?.name).toBe("آذربایجان شرقی");
    expect(findProvince("استان ناموجود")).toBeNull();
    expect(isValidProvince("")).toBe(false);
    expect(isValidProvince(null)).toBe(false);
  });

  it("accepts a city inside its province and rejects a city from another province", () => {
    expect(isCityInProvince("تهران", "تهران")).toBe(true);
    expect(isCityInProvince("تبریز", "آذربایجان شرقی")).toBe(true);
    expect(isCityInProvince("تبریز", "تهران")).toBe(false);
    expect(isCityInProvince("شهر ناموجود", "تهران")).toBe(false);
    expect(isCityInProvince("تهران", "استان ناموجود")).toBe(false);
  });

  it("matches a city typed with Arabic glyphs / without ZWNJ", () => {
    expect(isCityInProvince("بستان آباد", "آذربایجان شرقی")).toBe(true);
    expect(canonicalCityInProvince("بستان آباد", "آذربایجان شرقی")).toBe("بستان‌آباد");
  });

  it("returns the canonical city list for a province and empty for unknown", () => {
    expect(citiesOfProvince("تهران")).toContain("تهران");
    expect(citiesOfProvince("استان ناموجود")).toEqual([]);
  });
});
