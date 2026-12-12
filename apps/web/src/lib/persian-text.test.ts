import { describe, expect, it } from "vitest";
import {
  expandSynonyms,
  levenshtein,
  matchesSearch,
  normalizePersianText,
  wordFuzzyMatch,
} from "./persian-text";

describe("normalizePersianText", () => {
  const cases: Array<[string, string]> = [
    ["می‌روم", "می روم"], // half-space → space
    ["مي‌روم", "می روم"], // Arabic Yeh + half-space
    ["کتاب", "کتاب"],
    ["كتاب", "کتاب"], // Arabic Kaf → Persian
    ["روزِ‌آفتابی", "روز آفتابی"], // kasra removed, half-space → space
    ["سینما ۱۴۰۵", "سینما 1405"], // Persian digits → ASCII
    ["سینما ١٤٠٥", "سینما 1405"], // Arabic digits → ASCII
    ["  تهران   امروز ", "تهران امروز"], // collapse + trim
    ["دوستدار", "دوستدار"],
  ];

  it.each(cases)("normalizes %j → %j", (input, expected) => {
    expect(normalizePersianText(input)).toBe(expected);
  });

  it("is idempotent", () => {
    const once = normalizePersianText("مي‌روم كجا؟ ۱۴۰۵");
    expect(normalizePersianText(once)).toBe(once);
  });
});

describe("levenshtein", () => {
  it("is 0 for identical strings", () => {
    expect(levenshtein("کتاب", "کتاب")).toBe(0);
  });
  it("counts a single substitution", () => {
    expect(levenshtein("کتاب", "کتیب")).toBe(1);
  });
  it("counts insertion", () => {
    expect(levenshtein("سینما", "سینمام")).toBe(1);
  });
  it("counts deletion", () => {
    expect(levenshtein("سینما", "سینم")).toBe(1);
  });
  it("is symmetric", () => {
    expect(levenshtein("تهران", "تهرون")).toBe(levenshtein("تهرون", "تهران"));
  });
});

describe("wordFuzzyMatch", () => {
  it("matches short words only exactly", () => {
    expect(wordFuzzyMatch("کوه", "کوه")).toBe(true);
    expect(wordFuzzyMatch("کوه", "کوهه")).toBe(false); // length 3 → exact only
  });
  it("allows one typo for 4+ char words", () => {
    expect(wordFuzzyMatch("سینما", "سینمما")).toBe(true);
    expect(wordFuzzyMatch("سینما", "سینمز")).toBe(true);
  });
  it("rejects two typos", () => {
    expect(wordFuzzyMatch("سینما", "سیمبا")).toBe(false);
  });
});

describe("expandSynonyms", () => {
  it("returns the word plus known synonyms", () => {
    expect(expandSynonyms("سینما")).toEqual(["سینما", "فیلم", "پردیس"]);
  });
  it("returns just the word when no synonym exists", () => {
    expect(expandSynonyms("کتاب")).toEqual(["کتاب"]);
  });
  it("is symmetric (a synonym expands back to its key)", () => {
    expect(expandSynonyms("فیلم")).toEqual(["فیلم", "سینما"]);
  });
});

describe("matchesSearch", () => {
  it("matches exact", () => {
    expect(matchesSearch("سینما", "شب سینما در پارک")).toBe(true);
  });
  it("matches a synonym", () => {
    expect(matchesSearch("فیلم", "شب سینما در پارک")).toBe(true);
  });
  it("tolerates a typo on a long word", () => {
    expect(matchesSearch("سینما", "سینمای شب")).toBe(true);
  });
  it("matches across half-space vs space", () => {
    expect(matchesSearch("می شود", "این اتفاق می‌شود")).toBe(true);
  });
  it("requires every token to match", () => {
    expect(matchesSearch("سینما کوه", "شب سینما")).toBe(false);
  });
  it("empty query matches anything", () => {
    expect(matchesSearch("", "anything")).toBe(true);
  });
});
