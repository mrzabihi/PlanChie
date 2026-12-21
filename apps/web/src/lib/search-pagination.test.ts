import { describe, expect, it } from "vitest";
import { appendPage, canLoadMore, nextPageParams, type PageGroup } from "./search-pagination";

function group(overrides: Partial<PageGroup> = {}): PageGroup {
  return {
    type: "channel",
    count: 5,
    items: [],
    nextCursor: null,
    ...overrides,
  };
}

describe("SR09 — canLoadMore", () => {
  it("is true only when a next cursor exists", () => {
    expect(canLoadMore(group({ nextCursor: "abc" }))).toBe(true);
    expect(canLoadMore(group({ nextCursor: null }))).toBe(false);
    expect(canLoadMore(null)).toBe(false);
    expect(canLoadMore(undefined)).toBe(false);
  });
});

describe("SR09 — appendPage", () => {
  it("appends the next page and keeps the newest cursor", () => {
    const first = group({
      items: [
        { type: "channel", id: "a" },
        { type: "channel", id: "b" },
      ],
      nextCursor: "c1",
    });
    const second = group({
      items: [
        { type: "channel", id: "c" },
        { type: "channel", id: "d" },
      ],
      nextCursor: "c2",
    });
    const merged = appendPage(first, second);
    expect(merged.items.map((i) => i.id)).toEqual(["a", "b", "c", "d"]);
    expect(merged.nextCursor).toBe("c2");
    expect(merged.count).toBe(5);
  });

  it("de-duplicates by (type, id) so a replayed page never repeats a row", () => {
    const first = group({
      items: [
        { type: "channel", id: "a" },
        { type: "channel", id: "b" },
      ],
      nextCursor: "c1",
    });
    const replay = group({
      items: [
        { type: "channel", id: "b" },
        { type: "channel", id: "c" },
      ],
      nextCursor: null,
    });
    const merged = appendPage(first, replay);
    expect(merged.items.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(merged.nextCursor).toBeNull();
  });

  it("treats the same id in a different type as a different row", () => {
    const first = group({ items: [{ type: "channel", id: "x" }] });
    const second = group({ items: [{ type: "plan", id: "x" }] });
    const merged = appendPage(first, second);
    expect(merged.items.length).toBe(2);
  });
});

describe("SR09 — nextPageParams", () => {
  it("carries the query, scope and cursor", () => {
    const params = nextPageParams("  کتاب  ", "channel", "cur-1");
    expect(params.get("q")).toBe("کتاب");
    expect(params.get("scope")).toBe("channel");
    expect(params.get("cursor")).toBe("cur-1");
  });
});
