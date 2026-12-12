import { describe, expect, it } from "vitest";
import { SURFACE_DEFAULTS, TOPIC_STICKERS, WORLD_STICKERS, isSensitive } from "@planchie/core/artwork";
import { searchStickers, suggestStickerIds, toLookup, type StickerMeta } from "./stickers";

function meta(id: number, fa: string, en: string): StickerMeta {
  const p = String(id).padStart(3, "0");
  return {
    id,
    fa,
    en,
    path: `webp/${p}.webp`,
    icon: `icons/${p}.webp`,
    svg: null,
    hash: "h",
  };
}

const items: StickerMeta[] = [
  meta(39, "کتاب خواندن", "book and glasses"),
  meta(47, "قهوه", "latte coffee"),
  meta(397, "طبیعت", "sprout in hand"),
  meta(174, "سیگار کشیدن", "cigarette in ashtray"),
];

describe("toLookup", () => {
  const lookup = toLookup({ version: "v1", hash: "h", count: 4, items });
  it("resolves a known id", () => expect(lookup.get(39)?.fa).toBe("کتاب خواندن"));
  it("returns null for an unknown id", () => expect(lookup.get(999)).toBeNull());
});

describe("suggestStickerIds", () => {
  it("ranks a topic match first", () => {
    const ids = suggestStickerIds({ surface: "plan", topic: "شب کتابخوانی" });
    expect(ids[0]).toBe(TOPIC_STICKERS["کتاب"]);
  });

  it("falls back to the world sticker", () => {
    const ids = suggestStickerIds({ surface: "plan", world: "طبیعت", topic: "چیز ناشناخته" });
    expect(ids).toContain(WORLD_STICKERS["طبیعت"]);
  });

  it("always includes the surface default", () => {
    expect(suggestStickerIds({ surface: "plan" })).toContain(SURFACE_DEFAULTS["plan"]);
  });

  it("is deterministic and sensitive-free", () => {
    const a = suggestStickerIds({ surface: "plan", topic: "کمپ" });
    const b = suggestStickerIds({ surface: "plan", topic: "کمپ" });
    expect(a).toEqual(b);
    expect(a.every((id) => !isSensitive(id))).toBe(true);
  });

  it("respects the limit", () => {
    expect(suggestStickerIds({ surface: "plan" }, 5).length).toBeLessThanOrEqual(5);
  });
});

describe("searchStickers", () => {
  it("returns empty for a blank query", () => {
    expect(searchStickers(items, "   ")).toEqual([]);
  });

  it("matches a Persian label", () => {
    expect(searchStickers(items, "کتاب")[0]?.id).toBe(39);
  });

  it("normalizes Arabic Kaf (كتاب → کتاب)", () => {
    expect(searchStickers(items, "كتاب")[0]?.id).toBe(39);
  });

  it("matches an English label", () => {
    expect(searchStickers(items, "coffee")[0]?.id).toBe(47);
  });

  it("keeps sensitive stickers reachable via explicit search", () => {
    expect(searchStickers(items, "سیگار").some((m) => m.id === 174)).toBe(true);
  });
});
