import { describe, expect, it } from "vitest";
import {
  activeOptionId,
  describeActiveOption,
  describeResultCount,
  enterIntent,
  escapeClosesPopup,
  isNavKey,
  nextActiveIndex,
  selectionEffect,
  tabClosesPopup,
} from "./search-keyboard";

describe("SR07 — arrow / Home / End navigation", () => {
  it("recognises only the navigation keys", () => {
    expect(isNavKey("ArrowDown")).toBe(true);
    expect(isNavKey("ArrowUp")).toBe(true);
    expect(isNavKey("Home")).toBe(true);
    expect(isNavKey("End")).toBe(true);
    expect(isNavKey("Enter")).toBe(false);
    expect(isNavKey("Escape")).toBe(false);
    expect(isNavKey("Tab")).toBe(false);
  });

  it("ArrowDown from nothing lands on the first option and wraps", () => {
    expect(nextActiveIndex(-1, 3, "ArrowDown")).toBe(0);
    expect(nextActiveIndex(0, 3, "ArrowDown")).toBe(1);
    expect(nextActiveIndex(2, 3, "ArrowDown")).toBe(0);
  });

  it("ArrowUp from nothing lands on the last option and wraps", () => {
    expect(nextActiveIndex(-1, 3, "ArrowUp")).toBe(2);
    expect(nextActiveIndex(2, 3, "ArrowUp")).toBe(1);
    expect(nextActiveIndex(0, 3, "ArrowUp")).toBe(2);
  });

  it("Home and End jump to the edges", () => {
    expect(nextActiveIndex(1, 5, "Home")).toBe(0);
    expect(nextActiveIndex(1, 5, "End")).toBe(4);
  });

  it("an empty list never yields an active index", () => {
    expect(nextActiveIndex(-1, 0, "ArrowDown")).toBe(-1);
    expect(nextActiveIndex(0, 0, "ArrowUp")).toBe(-1);
    expect(nextActiveIndex(0, 0, "Home")).toBe(-1);
    expect(nextActiveIndex(0, 0, "End")).toBe(-1);
  });
});

describe("SR07 — Enter, Escape and Tab", () => {
  it("Enter selects only when the popup is open with an active option", () => {
    expect(enterIntent(true, 0)).toBe("select");
    expect(enterIntent(true, 2)).toBe("select");
    expect(enterIntent(true, -1)).toBe("submit");
    expect(enterIntent(false, 0)).toBe("submit");
  });

  it("Escape closes the popup", () => {
    expect(escapeClosesPopup("Escape")).toBe(true);
    expect(escapeClosesPopup("Enter")).toBe(false);
  });

  it("Tab closes the popup and never selects", () => {
    expect(tabClosesPopup("Tab")).toBe(true);
    expect(tabClosesPopup("Enter")).toBe(false);
  });
});

describe("SR07 — active option id and announcements", () => {
  it("maps the active index to the option id", () => {
    expect(activeOptionId(0)).toBe("suggestion-0");
    expect(activeOptionId(4)).toBe("suggestion-4");
    expect(activeOptionId(-1)).toBeUndefined();
  });

  it("announces the active option with Persian digits", () => {
    const items = [{ title: "شب شعر" }, { title: "یوگا" }, { title: "کاشی" }];
    expect(describeActiveOption(items, 1)).toBe("گزینه ۲ از ۳: یوگا");
    expect(describeActiveOption(items, -1)).toBeNull();
    expect(describeActiveOption(items, 9)).toBeNull();
  });

  it("announces the result count", () => {
    expect(describeResultCount(0)).toBe("نتیجه‌ای پیدا نشد");
    expect(describeResultCount(12)).toBe("۱۲ نتیجه پیدا شد");
  });
});

describe("SR07 — selection never signs up or joins", () => {
  it("selection is a plain GET navigation in a new tab", () => {
    const effect = selectionEffect({ href: "/plans/abc" });
    expect(effect).toEqual({ href: "/plans/abc", method: "GET", newTab: true, mutates: false });
  });
});
