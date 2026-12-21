/**
 * RG02 — server-side artwork resolution.
 *
 * `artChoiceSrc` turns a persisted `artChoice` (jsonb, so `unknown`) into a
 * public sticker URL, or null when it is not a sticker. The client never
 * imports the sticker index — it receives the resolved string.
 */
import { describe, expect, it } from "vitest";
import { artChoiceSrc, planArtSrc, withPlanArt, withPlanArtList } from "./plan-art";
import { stickerPath } from "./sticker-assets";
import type { DiscoveryPlan } from "@planchie/core";

function plan(over: Partial<DiscoveryPlan> = {}): DiscoveryPlan {
  return {
    id: "p1",
    title: "پلن",
    summary: null,
    world: "فرهنگ",
    deliveryMode: "onsite",
    priceModel: "free",
    capacity: 10,
    seatsTaken: 0,
    startsAt: null,
    endsAt: null,
    venue: { venueName: null, addressBand: null, city: null, lat: null, lng: null },
    live: false,
    demo: true,
    source: "planchie-dev",
    checkedAt: new Date(0).toISOString(),
    confidence: 0.4,
    artChoice: null,
    ...over,
  };
}

describe("RG02 — artChoiceSrc", () => {
  it("resolves a sticker choice to the same public URL as stickerPath", () => {
    const src = artChoiceSrc({ kind: "sticker", id: 1, version: "v1" });
    expect(src).toBe(stickerPath(1));
    expect(src).toMatch(/^\/brand\/stickers\/v1\/webp\/001-.+\.webp$/);
  });

  it("returns null for an unknown sticker id (no fabricated path)", () => {
    expect(artChoiceSrc({ kind: "sticker", id: 99999, version: "v1" })).toBeNull();
  });

  it("returns null for non-sticker choices and malformed jsonb", () => {
    expect(artChoiceSrc({ kind: "auto" })).toBeNull();
    expect(artChoiceSrc({ kind: "upload", key: "k" })).toBeNull();
    expect(artChoiceSrc({ kind: "none" })).toBeNull();
    expect(artChoiceSrc(null)).toBeNull();
    expect(artChoiceSrc(undefined)).toBeNull();
    expect(artChoiceSrc("sticker")).toBeNull();
    expect(artChoiceSrc({ kind: "sticker", id: "1" })).toBeNull();
  });

  it("planArtSrc is the same resolver", () => {
    expect(planArtSrc).toBe(artChoiceSrc);
  });
});

describe("RG02 — withPlanArt / withPlanArtList", () => {
  it("attaches artSrc from the persisted choice without mutating the input", () => {
    const input = plan({ artChoice: { kind: "sticker", id: 1 } });
    const out = withPlanArt(input);
    expect(out.artSrc).toBe(stickerPath(1));
    expect(input.artSrc).toBeUndefined();
  });

  it("leaves artSrc null when the plan has no explicit sticker", () => {
    expect(withPlanArt(plan()).artSrc).toBeNull();
  });

  it("maps a list in order", () => {
    const list = withPlanArtList([
      plan({ id: "a", artChoice: { kind: "sticker", id: 1 } }),
      plan({ id: "b", artChoice: null }),
    ]);
    expect(list.map((p) => p.id)).toEqual(["a", "b"]);
    expect(list[0]?.artSrc).toBe(stickerPath(1));
    expect(list[1]?.artSrc).toBeNull();
  });
});
