import { describe, it, expect } from "vitest";
import { normalizeForSearch, normalizeQuery } from "./normalize-search";

describe("normalizeForSearch", () => {
  it("folds Arabic glyphs to Persian", () => {
    expect(normalizeForSearch("رفقا")).toBe("رفقا"); // Arabic kaf → Persian kaf
    expect(normalizeForSearch("ميروم")).toBe("میروم"); // Arabic yeh → Persian yeh
    expect(normalizeForSearch("كرج")).toBe("کرج");
    expect(normalizeForSearch("مكة")).toBe("مکه"); // taa marbuta → heh
  });

  it("removes half-space (ZWNJ) so spacing variants match", () => {
    const withHalf = "می\u200cروم";
    const without = "میروم";
    expect(normalizeForSearch(withHalf)).toBe(without);
  });

  it("strips Arabic diacritics and tatweel", () => {
    expect(normalizeForSearch("سَلام")).toBe("سلام");
    expect(normalizeForSearch("سـلام")).toBe("سلام");
  });

  it("lowercases latin and collapses whitespace", () => {
    expect(normalizeForSearch("  Cafe   DE   Naderi ")).toBe("cafe de naderi");
    expect(normalizeForSearch("کافه\t\tنادری")).toBe("کافه نادری");
  });
});

describe("normalizeQuery", () => {
  it("strips leading @ and #", () => {
    expect(normalizeQuery("@رفقا")).toBe("رفقا");
    expect(normalizeQuery("#طبیعت")).toBe("طبیعت");
    expect(normalizeQuery("رفقا")).toBe("رفقا");
  });

  it("still normalizes after stripping", () => {
    expect(normalizeQuery("@رفقا")).toBe("رفقا"); // Arabic kaf folded
  });
});
