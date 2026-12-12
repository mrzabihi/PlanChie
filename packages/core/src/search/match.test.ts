import { describe, it, expect } from "vitest";
import { bestMatchScore, matchesQuery, trigramSimilarity, MIN_MATCH_SCORE } from "./match";

describe("trigramSimilarity", () => {
  it("scores exact substring (and prefix) matches as 1.0", () => {
    expect(trigramSimilarity("کتابخوانی", "کتاب")).toBe(1);
    expect(trigramSimilarity("کتاب", "کتابخوانی")).toBe(1);
    expect(trigramSimilarity("کتابخوانی", "کتابخوانی")).toBe(1);
  });

  it("folds Arabic glyphs and half-space so the spelling family matches", () => {
    const zwnj = "کتاب\u200cخوانی"; // Persian kaf + half-space
    const joined = "کتابخوانی"; // no separator
    const arabicSpace = "\u0643\u062a\u0627\u0628 \u062e\u0648\u0627\u0646\u064a"; // Arabic kaf + full space
    // half-space is removed, so the ZWNJ form equals the joined form exactly
    expect(trigramSimilarity(zwnj, joined)).toBe(1);
    // a full space is a real separator — a strong fuzzy hit, not an exact one
    expect(trigramSimilarity(arabicSpace, joined)).toBeGreaterThanOrEqual(MIN_MATCH_SCORE);
  });

  it("treats full-space vs half-space as a strong (but fuzzy) match", () => {
    // A full space is a real separator (e.g. «کافه نادری»), so it is not
    // collapsed away; pg_trgm likewise scores this near-miss high, not 1.0.
    const s = trigramSimilarity("کتاب خوانی", "کتاب\u200cخوانی");
    expect(s).toBeGreaterThanOrEqual(MIN_MATCH_SCORE);
    expect(s).toBeLessThan(1);
  });

  it("scores near-typos with trigram overlap above the threshold", () => {
    const s = trigramSimilarity("کتابخانی", "کتابخوانی");
    expect(s).toBeGreaterThanOrEqual(MIN_MATCH_SCORE);
    expect(s).toBeLessThan(1);
  });

  it("scores unrelated strings below the threshold", () => {
    expect(trigramSimilarity("کتابخوانی", "کوهنوردی")).toBeLessThan(MIN_MATCH_SCORE);
  });
});

describe("bestMatchScore / matchesQuery", () => {
  const fields = ["کتابخوانی در پارک", "بحث آزاد درباره رمان", "پارک لاله"];

  it("matches across any field", () => {
    expect(bestMatchScore(fields, "پارک")).toBe(1);
    expect(matchesQuery(fields, "پارک")).toBe(true);
  });

  it("matches a typo'd word via a nearby field", () => {
    expect(matchesQuery(fields, "کتابخانی")).toBe(true);
  });

  it("rejects an unrelated query", () => {
    expect(matchesQuery(fields, "شنا")).toBe(false);
  });

  it("empty query matches everything", () => {
    expect(bestMatchScore(fields, "")).toBe(1);
    expect(matchesQuery(fields, "   ")).toBe(true);
  });
});
