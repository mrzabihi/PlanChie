import { describe, expect, it } from "vitest";
import { SURFACE_DEFAULTS, TOPIC_STICKERS, WORLD_STICKERS, isSensitive, sensitiveCategories } from "./meta";
import { normalizeForMatch, resolveArt, type StickerIndex } from "./resolve";

// `noUncheckedIndexedAccess` makes record indexing `number | undefined`; assert
// the curated keys exist once here so the rest of the file reads cleanly.
const PLAN_DEFAULT = SURFACE_DEFAULTS["plan"]!;
const GROUP_DEFAULT = SURFACE_DEFAULTS["group"]!;
const INVITE_DEFAULT = SURFACE_DEFAULTS["invite"]!;
const BOOK = TOPIC_STICKERS["کتاب"]!;
const CONCERT = TOPIC_STICKERS["کنسرت"]!;
const CAMP = TOPIC_STICKERS["کمپ"]!;
const POTTERY = TOPIC_STICKERS["کوزه‌گری"]!;
const COFFEE = TOPIC_STICKERS["قهوه"]!;
const NATURE = WORLD_STICKERS["طبیعت"]!;

/** Tiny in-memory index with the handful of ids the tests exercise. */
function makeIndex(): StickerIndex {
  const data: Record<number, { fa: string; en: string; path: string | null; icon: string | null }> = {
    [PLAN_DEFAULT]: { fa: "تجربه", en: "adventure compass", path: "webp/354-adventure-compass.webp", icon: "icons/354-adventure-compass.webp" },
    [GROUP_DEFAULT]: { fa: "گروه", en: "three friends", path: "webp/430-three-friends.webp", icon: "icons/430-three-friends.webp" },
    [INVITE_DEFAULT]: { fa: "کارت دعوت", en: "sealed envelope", path: "webp/004-sealed-envelope.webp", icon: "icons/004-sealed-envelope.webp" },
    [BOOK]: { fa: "کتاب خواندن", en: "book and glasses", path: "webp/039-book-and-glasses.webp", icon: "icons/039-book-and-glasses.webp" },
    [CONCERT]: { fa: "کنسرت", en: "live concert stage", path: "webp/032-live-concert-stage.webp", icon: "icons/032-live-concert-stage.webp" },
    [CAMP]: { fa: "کمپ کردن", en: "camping tent", path: "webp/157-camping-tent-in-forest.webp", icon: "icons/157-camping-tent-in-forest.webp" },
    [POTTERY]: { fa: "کوزه‌گری", en: "potter wheel", path: "webp/412-potter-wheel.webp", icon: "icons/412-potter-wheel.webp" },
    [COFFEE]: { fa: "قهوه", en: "latte", path: "webp/047-latte.webp", icon: "icons/047-latte.webp" },
    [NATURE]: { fa: "طبیعت", en: "sprout in hand", path: "webp/397-sprout-in-hand.webp", icon: "icons/397-sprout-in-hand.webp" },
    [174]: { fa: "سیگار کشیدن", en: "cigarette in ashtray", path: "webp/174-cigarette-in-ashtray.webp", icon: "icons/174-cigarette-in-ashtray.webp" },
  };
  return { get: (id) => data[id] ?? null };
}

describe("normalizeForMatch", () => {
  it("unifies ي/ك, strips diacritics and half-space", () => {
    expect(normalizeForMatch("کتاب‌خوانی")).toBe("کتاب خوانی");
    expect(normalizeForMatch("كتاب")).toBe("کتاب");
    expect(normalizeForMatch("سفالگری")).toBe("سفالگری");
  });
});

describe("resolveArt — explicit choice", () => {
  it("honors a valid sticker choice", () => {
    const r = resolveArt(makeIndex(), {
      surface: "plan",
      choice: { kind: "sticker", id: COFFEE, version: "v1" },
      topic: "کتابخوانی",
    });
    expect(r.kind).toBe("sticker");
    expect(r.stickerId).toBe(COFFEE);
    expect(r.src).toContain("/brand/stickers/v1/webp/");
    expect(r.reason).toBe("انتخاب خودت");
  });

  it("degrades an invalid persisted id to auto", () => {
    const r = resolveArt(makeIndex(), {
      surface: "plan",
      choice: { kind: "sticker", id: 999999, version: "v1" },
      topic: "کنسرت",
    });
    expect(r.kind).toBe("sticker");
    expect(r.stickerId).toBe(CONCERT);
    expect(r.reason).toContain("موضوع");
  });

  it("honors none", () => {
    const r = resolveArt(makeIndex(), { surface: "plan", choice: { kind: "none" } });
    expect(r.kind).toBe("none");
    expect(r.src).toBeNull();
  });
});

describe("resolveArt — auto path", () => {
  it("picks the topic sticker deterministically", () => {
    const r = resolveArt(makeIndex(), { surface: "plan", topic: "شب کتابخوانی" });
    expect(r.stickerId).toBe(BOOK);
    expect(r.reason).toContain("کتاب");
  });

  it("falls back to the world when topic has no match", () => {
    const r = resolveArt(makeIndex(), { surface: "plan", world: "طبیعت", topic: "یک چیز ناشناخته" });
    expect(r.stickerId).toBe(NATURE);
    expect(r.reason).toContain("طبیعت");
  });

  it("falls back to the surface default with neither topic nor world", () => {
    const r = resolveArt(makeIndex(), { surface: "plan" });
    expect(r.stickerId).toBe(PLAN_DEFAULT);
    expect(r.reason).toContain("پیش‌فرض");
  });

  it("is deterministic (no randomness)", () => {
    const a = resolveArt(makeIndex(), { surface: "plan", topic: "کمپ" });
    const b = resolveArt(makeIndex(), { surface: "plan", topic: "کمپ" });
    expect(a.stickerId).toBe(b.stickerId);
    expect(a.stickerId).toBe(CAMP);
  });
});

describe("NO 6 pack (ids 449–816) is a first-class citizen", () => {
  // A minimal index that includes a NO 6 sticker (id 449, جزیره هنگام).
  const no6Index: StickerIndex = {
    get: (id) =>
      id === 449
        ? { fa: "جزیره هنگام", en: "Hengam island", path: "webp/449-hengam-island.webp", icon: "icons/449-hengam-island.webp" }
        : null,
  };

  it("an explicit NO 6 sticker resolves to itself", () => {
    const art = resolveArt(no6Index, {
      surface: "plan",
      choice: { kind: "sticker", id: 449, version: "v1" },
    });
    expect(art.stickerId).toBe(449);
    expect(art.src).toContain("449");
    expect(art.reason).toBe("انتخاب خودت");
  });

  it("a NO 6 topic maps to a NO 6 id", () => {
    // «جزیره» was added to TOPIC_STICKERS pointing at a NO 6 sticker.
    const id = TOPIC_STICKERS["جزیره"]!;
    expect(id).toBeGreaterThanOrEqual(449);
    expect(id).toBeLessThanOrEqual(816);
  });

  it("a NO 6 adventure topic maps into the NO 6 range", () => {
    const id = TOPIC_STICKERS["پاراگلایدر"]!;
    expect(id).toBeGreaterThanOrEqual(449);
    expect(id).toBeLessThanOrEqual(816);
  });
});

describe("sensitive filtering", () => {
  it("flags the tobacco sticker as sensitive", () => {
    expect(isSensitive(174)).toBe(true);
    expect(sensitiveCategories(174)).toContain("tobacco");
  });

  it("auto resolution never lands on a sensitive id", () => {
    // all curated maps reference safe ids only — spot-check a few
    for (const id of Object.values(TOPIC_STICKERS)) expect(isSensitive(id)).toBe(false);
    for (const id of Object.values(SURFACE_DEFAULTS)) expect(isSensitive(id)).toBe(false);
  });
});
