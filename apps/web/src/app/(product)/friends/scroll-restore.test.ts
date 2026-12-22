import { describe, expect, it } from "vitest";
import { RELATIONS_TAB_KEY, resolveRelationsTab } from "./scroll-restore";

describe("relations tab persistence (PR11)", () => {
  it("restores a known tab key", () => {
    expect(resolveRelationsTab("saved")).toBe("saved");
    expect(resolveRelationsTab("requests")).toBe("requests");
    expect(resolveRelationsTab("groups")).toBe("groups");
    expect(resolveRelationsTab("suggestions")).toBe("suggestions");
    expect(resolveRelationsTab("friends")).toBe("friends");
  });

  it("falls back to friends for missing or unknown values", () => {
    expect(resolveRelationsTab(null)).toBe("friends");
    expect(resolveRelationsTab("")).toBe("friends");
    expect(resolveRelationsTab("bogus")).toBe("friends");
  });

  it("uses a page-scoped sessionStorage key", () => {
    expect(RELATIONS_TAB_KEY).toBe("planchie:relations:tab");
  });
});
