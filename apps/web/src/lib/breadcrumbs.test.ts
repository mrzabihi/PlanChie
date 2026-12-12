import { describe, expect, it } from "vitest";
import { getBreadcrumbs } from "./breadcrumbs";

describe("getBreadcrumbs", () => {
  it("home is a single, unlinked item", () => {
    expect(getBreadcrumbs("/home")).toEqual([{ label: "خانه" }]);
  });

  it("root maps to home too", () => {
    expect(getBreadcrumbs("/")).toEqual([{ label: "خانه" }]);
  });

  it("discover has home + کشف", () => {
    expect(getBreadcrumbs("/discover")).toEqual([
      { label: "خانه", href: "/home" },
      { label: "کشف" },
    ]);
  });

  it("discover with a world filter adds the world label (data-driven)", () => {
    expect(getBreadcrumbs("/discover", { worldLabel: "طبیعت" })).toEqual([
      { label: "خانه", href: "/home" },
      { label: "کشف", href: "/discover" },
      { label: "طبیعت" },
    ]);
  });

  it("plan list", () => {
    expect(getBreadcrumbs("/plans")).toEqual([
      { label: "خانه", href: "/home" },
      { label: "پلن‌های من" },
    ]);
  });

  it("new plan", () => {
    expect(getBreadcrumbs("/plans/new")).toEqual([
      { label: "خانه", href: "/home" },
      { label: "پلن‌های من", href: "/plans" },
      { label: "پلن جدید" },
    ]);
  });

  it("plan detail resolves its title", () => {
    expect(getBreadcrumbs("/plans/abc123", { planTitle: "شب شعر" })).toEqual([
      { label: "خانه", href: "/home" },
      { label: "پلن‌های من", href: "/plans" },
      { label: "شب شعر" },
    ]);
  });

  it("plan detail without a title falls back to a generic label", () => {
    expect(getBreadcrumbs("/plans/abc123")).toEqual([
      { label: "خانه", href: "/home" },
      { label: "پلن‌های من", href: "/plans" },
      { label: "پلن" },
    ]);
  });

  it("groups", () => {
    expect(getBreadcrumbs("/groups")).toEqual([
      { label: "خانه", href: "/home" },
      { label: "گروه‌ها" },
    ]);
  });

  it("group detail resolves its name", () => {
    expect(getBreadcrumbs("/groups/g1", { groupName: "باشگاه کتاب" })).toEqual([
      { label: "خانه", href: "/home" },
      { label: "گروه‌ها", href: "/groups" },
      { label: "باشگاه کتاب" },
    ]);
  });

  it("profile", () => {
    expect(getBreadcrumbs("/profile")).toEqual([
      { label: "خانه", href: "/home" },
      { label: "زندگی من" },
    ]);
  });

  it("unknown route falls back to home only", () => {
    expect(getBreadcrumbs("/nope/not-a-route")).toEqual([{ label: "خانه", href: "/home" }]);
  });

  it("trailing slash is normalized", () => {
    expect(getBreadcrumbs("/discover/")).toEqual([
      { label: "خانه", href: "/home" },
      { label: "کشف" },
    ]);
  });
});
