import { describe, expect, it } from "vitest";
import {
  CONCEPT_LIBRARY,
  conceptStampSvgPath,
  conceptStickerSvgPath,
  conceptsByCategory,
  conceptsBySlug,
  getConcept,
  pickConceptVariant,
} from "./concept-library";

describe("concept library", () => {
  it("has 102 unique concepts", () => {
    expect(CONCEPT_LIBRARY).toHaveLength(102);
    expect(new Set(CONCEPT_LIBRARY.map((c) => c.id)).size).toBe(102);
  });

  it("has 78 distinct subject slugs", () => {
    expect(new Set(CONCEPT_LIBRARY.map((c) => c.slug)).size).toBe(78);
  });

  it("the six map/compass subjects each have five variants", () => {
    const mapSlugs = new Set(
      CONCEPT_LIBRARY.filter((c) => c.category === "maps").map((c) => c.slug),
    );
    expect(mapSlugs.size).toBe(6);
    for (const slug of mapSlugs) {
      const variants = conceptsBySlug(slug);
      expect(variants).toHaveLength(5);
      expect(variants.map((v) => v.variant)).toEqual([1, 2, 3, 4, 5]);
      // Every variant has a distinct style.
      expect(new Set(variants.map((v) => v.variantStyle)).size).toBe(5);
    }
  });

  it("every non-map subject has exactly one design", () => {
    const nonMap = CONCEPT_LIBRARY.filter((c) => c.category !== "maps");
    const bySlug = new Map<string, number>();
    for (const c of nonMap) bySlug.set(c.slug, (bySlug.get(c.slug) ?? 0) + 1);
    for (const [, count] of bySlug) expect(count).toBe(1);
  });

  it("keeps buy-on-credit and credit-ledger as separate concepts", () => {
    const buy = CONCEPT_LIBRARY.find((c) => c.slug === "buy-on-credit");
    const ledger = CONCEPT_LIBRARY.find((c) => c.slug === "credit-ledger");
    expect(buy).toBeDefined();
    expect(ledger).toBeDefined();
    expect(buy!.id).not.toBe(ledger!.id);
  });

  it("keeps Twitter and X as separate concepts", () => {
    const twitter = CONCEPT_LIBRARY.find((c) => c.slug === "twitter");
    const x = CONCEPT_LIBRARY.find((c) => c.slug === "x-network");
    expect(twitter).toBeDefined();
    expect(x).toBeDefined();
    expect(twitter!.id).not.toBe(x!.id);
  });

  it("every concept has a valid 3-colour palette", () => {
    for (const c of CONCEPT_LIBRARY) {
      for (const hex of [c.inkHex, c.accentHex, c.accent2Hex]) {
        expect(hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    }
  });

  it("pickConceptVariant is deterministic and in range", () => {
    const a = pickConceptVariant("compass", "tehran");
    const b = pickConceptVariant("compass", "tehran");
    expect(a?.id).toBe(b?.id);
    expect(a?.slug).toBe("compass");
    // A single-design subject always returns its one concept.
    const single = pickConceptVariant("twitter", "anything");
    expect(single?.slug).toBe("twitter");
    expect(pickConceptVariant("does-not-exist", "x")).toBeNull();
  });

  it("path helpers resolve to the v2 concept layout", () => {
    expect(conceptStickerSvgPath("PCX-001-V1")).toBe(
      "/passport/v2/concepts/stickers/svg/PCX-001-V1.svg",
    );
    expect(conceptStampSvgPath("PCX-001-V1")).toBe(
      "/passport/v2/concepts/stamps/svg/PCX-001-V1.svg",
    );
  });

  it("getConcept and conceptsByCategory work", () => {
    expect(getConcept("PCX-001-V1")?.slug).toBe("compass");
    expect(getConcept("PCX-999")).toBeNull();
    expect(conceptsByCategory("finance").length).toBeGreaterThan(0);
  });
});
