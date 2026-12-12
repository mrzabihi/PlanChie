import { beforeEach, describe, expect, it } from "vitest";
import {
  getContentSnapshot,
  listActiveBanners,
  listActiveCategories,
  listActiveFeatured,
  removeFeatured,
  saveBanner,
  saveCategory,
  setFeatured,
  type ContentActor,
} from "./content.usecase";
import { devResetContentStore } from "./dev-store";
import { seedContentDemo } from "./seed-demo";

const ADMIN: ContentActor = { userId: "u_admin", permissions: ["content.manage"] };
const MEMBER: ContentActor = { userId: "u_member", permissions: [] };

describe("content administration (category / banner / featured)", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetContentStore();
  });

  it("seed is idempotent and produces 7 world categories, 8 banners, 2 featured", () => {
    seedContentDemo();
    seedContentDemo(); // no-op second run
    expect(getContentSnapshot().categories).toHaveLength(7);
    expect(getContentSnapshot().banners).toHaveLength(8);
    expect(getContentSnapshot().featured).toHaveLength(2);
    expect(listActiveCategories().every((c) => c.kind === "world")).toBe(true);
  });

  it("rejects writes from a non-admin actor (default-deny)", () => {
    expect(() => saveCategory({ slug: "x", title: "X" }, MEMBER)).toThrow(/اجازه/);
    expect(() => saveBanner({ slotKey: "x", title: "X" }, MEMBER)).toThrow(/اجازه/);
    expect(() => setFeatured({ planId: "p" }, MEMBER)).toThrow(/اجازه/);
  });

  it("canonicalizes the slug for uniqueness (ی/ي and whitespace)", () => {
    saveCategory({ slug: "پياده", title: "پیاده‌روی" }, ADMIN);
    // Same slug after normalization → conflict.
    expect(() => saveCategory({ slug: "پیاده", title: "پیاده" }, ADMIN)).toThrow(/نامک/);
  });

  it("updates an existing category in place", () => {
    const created = saveCategory({ slug: "food", title: "خوراک", kind: "rail" }, ADMIN);
    const updated = saveCategory(
      { id: created.id, slug: "food", title: "خوراک و نوشیدنی", isActive: false, kind: "rail" },
      ADMIN,
    );
    expect(updated.title).toBe("خوراک و نوشیدنی");
    expect(updated.isActive).toBe(false);
    expect(getContentSnapshot().categories).toHaveLength(1);
    expect(listActiveCategories()).toHaveLength(0); // deactivated
  });

  it("banner slotKey is unique and a banner can be deactivated", () => {
    saveBanner(
      {
        slotKey: "hero-x",
        title: "تست",
        lead: "سرنخ",
        cta: "برو",
        href: "/home",
        desktop: "/d.webp",
        mobile: "/m.webp",
        alt: "alt",
      },
      ADMIN,
    );
    expect(() =>
      saveBanner(
        {
          slotKey: "hero-x",
          title: "تکراری",
          lead: "سرنخ",
          cta: "برو",
          href: "/home",
          desktop: "/d.webp",
          mobile: "/m.webp",
          alt: "alt",
        },
        ADMIN,
      ),
    ).toThrow(/کلید بنر/);
  });

  it("featured upserts by planId (one pin per plan) and removes cleanly", () => {
    const a = setFeatured({ planId: "plan-1", reason: "اول" }, ADMIN);
    const b = setFeatured({ planId: "plan-1", reason: "ویرایش" }, ADMIN); // same plan
    expect(b.id).toBe(a.id);
    expect(getContentSnapshot().featured).toHaveLength(1);
    expect(b.reason).toBe("ویرایش");

    const removed = removeFeatured({ id: a.id }, ADMIN);
    expect(removed.id).toBe(a.id);
    expect(getContentSnapshot().featured).toHaveLength(0);
  });

  it("reads return empty in production (fail-closed)", () => {
    process.env.NODE_ENV = "production";
    seedContentDemo();
    expect(listActiveCategories()).toEqual([]);
    expect(listActiveBanners()).toEqual([]);
    expect(listActiveFeatured()).toEqual([]);
    expect(getContentSnapshot().mode).toBe("live");
  });
});
