/**
 * Map a real plan World to the concept-library subjects that decorate it.
 *
 * The concept library (PCX-*) is a GRAPHIC LIBRARY — these stickers are never
 * auto-issued as badges. They are decoration/identity for a real plan category,
 * surfaced in the story, experience, category or passport views. This mapping
 * ties each of the seven Worlds to real concept slugs that genuinely fit it, so
 * the passport shows a sticker strip reflecting the worlds the user has actually
 * experienced — never invented data.
 *
 * Owner directive 2026-12-15: relate concepts to the real plan category/type;
 * map/compass subjects have five variants (pick one per page/city).
 */
import { pickConceptVariant, type ConceptDefinition } from "@planchie/core/passport/concepts";

/** World id → real concept slugs that decorate it. */
const WORLD_CONCEPTS: Record<string, string[]> = {
  آرامش: ["perfume", "medicine", "education"],
  ماجراجویی: ["compass", "iran-map", "suitcase"],
  اجتماعی: ["group-dance", "instagram", "hotel"],
  خلاقیت: ["graphic-designer", "musician", "education"],
  فرهنگ: ["tehran-map", "world-map", "education"],
  طبیعت: ["caspian-sea", "persian-gulf", "iran-map"],
  شبانه: ["koobideh-skewer", "hotel", "parking"],
};

/**
 * Resolve the concept stickers for a set of real plan worlds. Each world maps
 * to a few subjects; a deterministic variant is chosen per world so the same
 * world always shows the same sticker. Returns at most one concept per subject,
 * de-duplicated by slug.
 */
export function conceptsForWorlds(worlds: readonly string[]): ConceptDefinition[] {
  const seen = new Set<string>();
  const out: ConceptDefinition[] = [];
  for (const world of worlds) {
    const slugs = WORLD_CONCEPTS[world];
    if (!slugs) continue;
    for (const slug of slugs) {
      if (seen.has(slug)) continue;
      const concept = pickConceptVariant(slug, world);
      if (concept) {
        seen.add(slug);
        out.push(concept);
      }
    }
  }
  return out;
}
