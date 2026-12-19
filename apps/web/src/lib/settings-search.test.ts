import { describe, expect, it } from "vitest";
import { searchSettings } from "./settings-search";

describe("searchSettings (ST01)", () => {
  it("returns every section for an empty query", () => {
    expect(searchSettings("").map((s) => s.id)).toEqual([
      "account",
      "appearance",
      "interests",
      "notifications",
      "visibility",
      "security",
      "data",
      "soon",
    ]);
  });

  it("finds the security section by «نشست»", () => {
    expect(searchSettings("نشست").map((s) => s.id)).toContain("security");
  });

  it("finds the security section by «ورود»", () => {
    expect(searchSettings("ورود").map((s) => s.id)).toContain("security");
  });

  it("finds the notifications section by «اعلان»", () => {
    expect(searchSettings("اعلان").map((s) => s.id)).toContain("notifications");
  });

  it("normalizes Arabic yeh/kaf and half-space", () => {
    // «اعلانها» with Arabic yeh and no half-space still matches اعلان‌ها.
    expect(searchSettings("اعلانها").map((s) => s.id)).toContain("notifications");
    expect(searchSettings("علاقه مندی").map((s) => s.id)).toContain("interests");
  });

  it("returns an empty list for a query that matches nothing", () => {
    expect(searchSettings("xyz-no-such-setting")).toEqual([]);
  });

  it("ranks an exact label match first", () => {
    expect(searchSettings("ظاهر و تم")[0]?.id).toBe("appearance");
  });

  it("finds the visibility section by «حریم خصوصی» and «عمومی»", () => {
    expect(searchSettings("حریم خصوصی").map((s) => s.id)).toContain("visibility");
    expect(searchSettings("عمومی").map((s) => s.id)).toContain("visibility");
  });

  it("finds the security section by «راه ورود» (ST05)", () => {
    expect(searchSettings("راه ورود").map((s) => s.id)).toContain("security");
    expect(searchSettings("تغییر شماره").map((s) => s.id)).toContain("security");
  });

  it("finds the interests section by «تاریخچه» and «شخصی‌سازی» (ST07)", () => {
    expect(searchSettings("تاریخچه").map((s) => s.id)).toContain("interests");
    expect(searchSettings("تاریخچه جست‌وجو").map((s) => s.id)).toContain("interests");
    expect(searchSettings("شخصی‌سازی").map((s) => s.id)).toContain("interests");
    expect(searchSettings("پاک کردن تاریخچه").map((s) => s.id)).toContain("interests");
  });

  it("finds the visibility section by «مسدود» and «مجوز مکان» (ST09)", () => {
    expect(searchSettings("مسدود").map((s) => s.id)).toContain("visibility");
    expect(searchSettings("مسدود کردن").map((s) => s.id)).toContain("visibility");
    expect(searchSettings("مجوز مکان").map((s) => s.id)).toContain("visibility");
    expect(searchSettings("موقعیت").map((s) => s.id)).toContain("visibility");
  });
});
