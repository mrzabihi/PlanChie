import { describe, expect, it } from "vitest";
import { homeSearchHref } from "./home-search";

describe("home search target (SR01)", () => {
  it("opens discover browse for an empty query", () => {
    expect(homeSearchHref("")).toBe("/discover");
    expect(homeSearchHref("   ")).toBe("/discover");
  });

  it("encodes a Persian query into the results URL", () => {
    const href = homeSearchHref("کتاب‌خوانی");
    expect(href.startsWith("/discover?q=")).toBe(true);
    expect(decodeURIComponent(href.slice("/discover?q=".length))).toBe("کتاب‌خوانی");
  });

  it("trims surrounding whitespace before encoding", () => {
    expect(homeSearchHref("  سینما  ")).toBe("/discover?q=%D8%B3%DB%8C%D9%86%D9%85%D8%A7");
  });

  it("encodes characters that would break the query string", () => {
    expect(homeSearchHref("a&b=c")).toBe("/discover?q=a%26b%3Dc");
  });
});
