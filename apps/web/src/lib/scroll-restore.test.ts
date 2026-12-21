import { describe, expect, it } from "vitest";
import { parseScrollPosition, SCROLL_PREFIX } from "./scroll-restore";

describe("scroll restore (SR01)", () => {
  it("uses a per-tab sessionStorage prefix", () => {
    expect(SCROLL_PREFIX).toBe("planchie:scroll:");
  });

  it("parses a positive stored offset", () => {
    expect(parseScrollPosition("420")).toBe(420);
    expect(parseScrollPosition("0.5")).toBe(0.5);
  });

  it("rejects missing, zero, negative and non-numeric values", () => {
    expect(parseScrollPosition(null)).toBeNull();
    expect(parseScrollPosition("0")).toBeNull();
    expect(parseScrollPosition("-10")).toBeNull();
    expect(parseScrollPosition("abc")).toBeNull();
    expect(parseScrollPosition("")).toBeNull();
  });
});
