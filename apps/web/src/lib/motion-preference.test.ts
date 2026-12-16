import { describe, expect, it } from "vitest";
import {
  isSimpleBook,
  parseMotionMode,
  resolveMotion,
} from "./motion-preference";

describe("motion preference (ST06)", () => {
  it("parses known modes and falls back to system", () => {
    expect(parseMotionMode("reduce")).toBe("reduce");
    expect(parseMotionMode("full")).toBe("full");
    expect(parseMotionMode("system")).toBe("system");
    expect(parseMotionMode(null)).toBe("system");
    expect(parseMotionMode("bogus")).toBe("system");
  });

  it("system follows the OS reduced-motion flag", () => {
    expect(resolveMotion("system", true)).toBe("reduce");
    expect(resolveMotion("system", false)).toBe("full");
  });

  it("explicit choices override the OS flag", () => {
    expect(resolveMotion("reduce", false)).toBe("reduce");
    expect(resolveMotion("full", true)).toBe("full");
  });

  it("reduced motion puts the passport book in simple mode", () => {
    expect(isSimpleBook("reduce")).toBe(true);
    expect(isSimpleBook("full")).toBe(false);
  });
});
