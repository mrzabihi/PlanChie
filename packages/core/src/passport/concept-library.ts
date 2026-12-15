/**
 * PlanChie Passport — the concept sticker/stamp library (PCX-*).
 *
 * The art pack ships 102 concept assets across 78 slugs: six map/compass
 * subjects each have five variants (V1–V5, different `variant_style`), and the
 * other 72 subjects have one design each. These are a GRAPHIC LIBRARY — they are
 * NOT auto-issued as badges. They are decoration/identity for a real plan
 * category, surfaced in the story, experience, category or passport views.
 *
 * Owner directive 2026-12-15:
 *  - Resolve file paths from the catalog by id; never rename ids.
 *  - Map/compass subjects have 5 variants with `variant_style`; the UI may let
 *    the user pick, or use a different variant per page/city.
 *  - `buy-on-credit` and `credit-ledger` are separate concepts; `Twitter` and
 *    `X` stay separate.
 *  - Branded outputs are only a visual label of that concept — never imply an
 *    official logo, endorsement or business relationship.
 *
 * Generated from `apps/web/public/passport/v2/asset-catalog.json`.
 */

export type ConceptCategory =
  | "maps"
  | "social"
  | "professions"
  | "devices-social"
  | "hospitality-services"
  | "food-drink"
  | "health-items"
  | "personal-care"
  | "finance"
  | "home-learning";

export interface ConceptDefinition {
  /** Stable, unique id, e.g. `PCX-001-V1`. */
  id: string;
  /** Slug shared by a subject's variants (e.g. `compass`). */
  slug: string;
  /** Persian name. */
  nameFa: string;
  /** English label. */
  labelEn: string;
  /** Real category. */
  category: ConceptCategory;
  /** Glyph name. */
  glyph: string;
  /** 1-based variant number (1 for single-design subjects). */
  variant: number;
  /** Variant style (outline / route / coordinates / pinpoint / passport-seal / single). */
  variantStyle: string;
  /** Persian variant-style label. */
  variantStyleFa: string;
  /** Palette name. */
  palette: string;
  /** Primary ink colour. */
  inkHex: string;
  /** Accent colour. */
  accentHex: string;
  /** Second accent colour. */
  accent2Hex: string;
  /** Stamp shape. */
  stampShape: string;
}

/** The 102 concepts, in catalog order. */
export const CONCEPT_LIBRARY: readonly ConceptDefinition[] = [
  { id: "PCX-001-V1", slug: "compass", nameFa: "قطب‌نما", labelEn: "COMPASS", category: "maps", glyph: "compass", variant: 1, variantStyle: "outline", variantStyleFa: "خطوط پایه", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "circle" },
  { id: "PCX-001-V2", slug: "compass", nameFa: "قطب‌نما", labelEn: "COMPASS", category: "maps", glyph: "compass", variant: 2, variantStyle: "route", variantStyleFa: "مسیر سفر", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "oval" },
  { id: "PCX-001-V3", slug: "compass", nameFa: "قطب‌نما", labelEn: "COMPASS", category: "maps", glyph: "compass", variant: 3, variantStyle: "coordinates", variantStyleFa: "مختصات", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "rect" },
  { id: "PCX-001-V4", slug: "compass", nameFa: "قطب‌نما", labelEn: "COMPASS", category: "maps", glyph: "compass", variant: 4, variantStyle: "pinpoint", variantStyleFa: "نشان مکان", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "ticket" },
  { id: "PCX-001-V5", slug: "compass", nameFa: "قطب‌نما", labelEn: "COMPASS", category: "maps", glyph: "compass", variant: 5, variantStyle: "passport-seal", variantStyleFa: "مهر کلکسیونی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "roundrect" },
  { id: "PCX-002-V1", slug: "world-map", nameFa: "نقشه جهان", labelEn: "WORLD MAP", category: "maps", glyph: "world-globe", variant: 1, variantStyle: "outline", variantStyleFa: "خطوط پایه", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "circle" },
  { id: "PCX-002-V2", slug: "world-map", nameFa: "نقشه جهان", labelEn: "WORLD MAP", category: "maps", glyph: "world-globe", variant: 2, variantStyle: "route", variantStyleFa: "مسیر سفر", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "oval" },
  { id: "PCX-002-V3", slug: "world-map", nameFa: "نقشه جهان", labelEn: "WORLD MAP", category: "maps", glyph: "world-globe", variant: 3, variantStyle: "coordinates", variantStyleFa: "مختصات", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "rect" },
  { id: "PCX-002-V4", slug: "world-map", nameFa: "نقشه جهان", labelEn: "WORLD MAP", category: "maps", glyph: "world-globe", variant: 4, variantStyle: "pinpoint", variantStyleFa: "نشان مکان", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "ticket" },
  { id: "PCX-002-V5", slug: "world-map", nameFa: "نقشه جهان", labelEn: "WORLD MAP", category: "maps", glyph: "world-globe", variant: 5, variantStyle: "passport-seal", variantStyleFa: "مهر کلکسیونی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "roundrect" },
  { id: "PCX-003-V1", slug: "iran-map", nameFa: "نقشه ایران", labelEn: "IRAN MAP", category: "maps", glyph: "iran-map", variant: 1, variantStyle: "outline", variantStyleFa: "خطوط پایه", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "circle" },
  { id: "PCX-003-V2", slug: "iran-map", nameFa: "نقشه ایران", labelEn: "IRAN MAP", category: "maps", glyph: "iran-map", variant: 2, variantStyle: "route", variantStyleFa: "مسیر سفر", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "oval" },
  { id: "PCX-003-V3", slug: "iran-map", nameFa: "نقشه ایران", labelEn: "IRAN MAP", category: "maps", glyph: "iran-map", variant: 3, variantStyle: "coordinates", variantStyleFa: "مختصات", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "rect" },
  { id: "PCX-003-V4", slug: "iran-map", nameFa: "نقشه ایران", labelEn: "IRAN MAP", category: "maps", glyph: "iran-map", variant: 4, variantStyle: "pinpoint", variantStyleFa: "نشان مکان", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "ticket" },
  { id: "PCX-003-V5", slug: "iran-map", nameFa: "نقشه ایران", labelEn: "IRAN MAP", category: "maps", glyph: "iran-map", variant: 5, variantStyle: "passport-seal", variantStyleFa: "مهر کلکسیونی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "roundrect" },
  { id: "PCX-004-V1", slug: "tehran-map", nameFa: "نقشه تهران", labelEn: "TEHRAN MAP", category: "maps", glyph: "tehran-grid", variant: 1, variantStyle: "outline", variantStyleFa: "خطوط پایه", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "circle" },
  { id: "PCX-004-V2", slug: "tehran-map", nameFa: "نقشه تهران", labelEn: "TEHRAN MAP", category: "maps", glyph: "tehran-grid", variant: 2, variantStyle: "route", variantStyleFa: "مسیر سفر", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "oval" },
  { id: "PCX-004-V3", slug: "tehran-map", nameFa: "نقشه تهران", labelEn: "TEHRAN MAP", category: "maps", glyph: "tehran-grid", variant: 3, variantStyle: "coordinates", variantStyleFa: "مختصات", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "rect" },
  { id: "PCX-004-V4", slug: "tehran-map", nameFa: "نقشه تهران", labelEn: "TEHRAN MAP", category: "maps", glyph: "tehran-grid", variant: 4, variantStyle: "pinpoint", variantStyleFa: "نشان مکان", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "ticket" },
  { id: "PCX-004-V5", slug: "tehran-map", nameFa: "نقشه تهران", labelEn: "TEHRAN MAP", category: "maps", glyph: "tehran-grid", variant: 5, variantStyle: "passport-seal", variantStyleFa: "مهر کلکسیونی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "roundrect" },
  { id: "PCX-005-V1", slug: "persian-gulf", nameFa: "خلیج فارس", labelEn: "PERSIAN GULF", category: "maps", glyph: "gulf", variant: 1, variantStyle: "outline", variantStyleFa: "خطوط پایه", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "circle" },
  { id: "PCX-005-V2", slug: "persian-gulf", nameFa: "خلیج فارس", labelEn: "PERSIAN GULF", category: "maps", glyph: "gulf", variant: 2, variantStyle: "route", variantStyleFa: "مسیر سفر", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "oval" },
  { id: "PCX-005-V3", slug: "persian-gulf", nameFa: "خلیج فارس", labelEn: "PERSIAN GULF", category: "maps", glyph: "gulf", variant: 3, variantStyle: "coordinates", variantStyleFa: "مختصات", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "rect" },
  { id: "PCX-005-V4", slug: "persian-gulf", nameFa: "خلیج فارس", labelEn: "PERSIAN GULF", category: "maps", glyph: "gulf", variant: 4, variantStyle: "pinpoint", variantStyleFa: "نشان مکان", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "ticket" },
  { id: "PCX-005-V5", slug: "persian-gulf", nameFa: "خلیج فارس", labelEn: "PERSIAN GULF", category: "maps", glyph: "gulf", variant: 5, variantStyle: "passport-seal", variantStyleFa: "مهر کلکسیونی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "roundrect" },
  { id: "PCX-006-V1", slug: "caspian-sea", nameFa: "دریای خزر", labelEn: "CASPIAN SEA", category: "maps", glyph: "caspian", variant: 1, variantStyle: "outline", variantStyleFa: "خطوط پایه", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "circle" },
  { id: "PCX-006-V2", slug: "caspian-sea", nameFa: "دریای خزر", labelEn: "CASPIAN SEA", category: "maps", glyph: "caspian", variant: 2, variantStyle: "route", variantStyleFa: "مسیر سفر", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "oval" },
  { id: "PCX-006-V3", slug: "caspian-sea", nameFa: "دریای خزر", labelEn: "CASPIAN SEA", category: "maps", glyph: "caspian", variant: 3, variantStyle: "coordinates", variantStyleFa: "مختصات", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "rect" },
  { id: "PCX-006-V4", slug: "caspian-sea", nameFa: "دریای خزر", labelEn: "CASPIAN SEA", category: "maps", glyph: "caspian", variant: 4, variantStyle: "pinpoint", variantStyleFa: "نشان مکان", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "ticket" },
  { id: "PCX-006-V5", slug: "caspian-sea", nameFa: "دریای خزر", labelEn: "CASPIAN SEA", category: "maps", glyph: "caspian", variant: 5, variantStyle: "passport-seal", variantStyleFa: "مهر کلکسیونی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "roundrect" },
  { id: "PCX-007", slug: "group-dance", nameFa: "رقص گروهی بامزه", labelEn: "GROUP DANCE", category: "social", glyph: "dance", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "oval" },
  { id: "PCX-008", slug: "graphic-designer", nameFa: "گرافیک دیزاینر", labelEn: "GRAPHIC DESIGNER", category: "professions", glyph: "designer", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "circle" },
  { id: "PCX-009", slug: "product-manager", nameFa: "مدیر محصول", labelEn: "PRODUCT MANAGER", category: "professions", glyph: "product-manager", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "ticket" },
  { id: "PCX-010", slug: "programmer", nameFa: "برنامه‌نویس", labelEn: "PROGRAMMER", category: "professions", glyph: "code", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "rect" },
  { id: "PCX-011", slug: "frontend-developer", nameFa: "برنامه‌نویس فرانت‌اند", labelEn: "FRONT-END DEVELOPER", category: "professions", glyph: "frontend", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "roundrect" },
  { id: "PCX-012", slug: "backend-developer", nameFa: "برنامه‌نویس بک‌اند", labelEn: "BACK-END DEVELOPER", category: "professions", glyph: "backend", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "oval" },
  { id: "PCX-013", slug: "system-architect", nameFa: "معمار سیستم", labelEn: "SYSTEM ARCHITECT", category: "professions", glyph: "architecture", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "circle" },
  { id: "PCX-014", slug: "doctor", nameFa: "پزشک", labelEn: "DOCTOR", category: "professions", glyph: "doctor", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "ticket" },
  { id: "PCX-015", slug: "pharmacist", nameFa: "داروساز", labelEn: "PHARMACIST", category: "professions", glyph: "pharmacist", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "rect" },
  { id: "PCX-016", slug: "dentist", nameFa: "دندان‌پزشک", labelEn: "DENTIST", category: "professions", glyph: "dentist", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "roundrect" },
  { id: "PCX-017", slug: "orthopedist", nameFa: "ارتوپد", labelEn: "ORTHOPEDIST", category: "professions", glyph: "bone", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "oval" },
  { id: "PCX-018", slug: "database-engineer", nameFa: "دیتابیس‌کار", labelEn: "DATABASE", category: "professions", glyph: "database", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "circle" },
  { id: "PCX-019", slug: "bi-analyst", nameFa: "BI", labelEn: "BI ANALYST", category: "professions", glyph: "bi", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "ticket" },
  { id: "PCX-020", slug: "electrician", nameFa: "برقکار", labelEn: "ELECTRICIAN", category: "professions", glyph: "electrician", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "rect" },
  { id: "PCX-021", slug: "musician", nameFa: "موزیسین", labelEn: "MUSICIAN", category: "professions", glyph: "musician", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "roundrect" },
  { id: "PCX-022", slug: "guitarist", nameFa: "گیتاریست", labelEn: "GUITARIST", category: "professions", glyph: "guitar", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "oval" },
  { id: "PCX-023", slug: "drummer", nameFa: "درامر", labelEn: "DRUMMER", category: "professions", glyph: "drummer", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "circle" },
  { id: "PCX-024", slug: "banker", nameFa: "بانکدار", labelEn: "BANKER", category: "professions", glyph: "banker", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "ticket" },
  { id: "PCX-025", slug: "chef", nameFa: "آشپز", labelEn: "CHEF", category: "professions", glyph: "chef", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "rect" },
  { id: "PCX-026", slug: "tailor", nameFa: "خیاط", labelEn: "TAILOR", category: "professions", glyph: "tailor", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "roundrect" },
  { id: "PCX-027", slug: "accountant", nameFa: "حسابدار", labelEn: "ACCOUNTANT", category: "professions", glyph: "accountant", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "oval" },
  { id: "PCX-028", slug: "computer", nameFa: "کامپیوتر", labelEn: "COMPUTER", category: "devices-social", glyph: "computer", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "circle" },
  { id: "PCX-029", slug: "laptop", nameFa: "لپ‌تاپ", labelEn: "LAPTOP", category: "devices-social", glyph: "laptop", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "ticket" },
  { id: "PCX-030", slug: "tablet", nameFa: "تبلت", labelEn: "TABLET", category: "devices-social", glyph: "tablet", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "rect" },
  { id: "PCX-031", slug: "mobile", nameFa: "موبایل", labelEn: "MOBILE", category: "devices-social", glyph: "mobile", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "roundrect" },
  { id: "PCX-032", slug: "internet", nameFa: "اینترنت", labelEn: "INTERNET", category: "devices-social", glyph: "internet", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "oval" },
  { id: "PCX-033", slug: "instagram", nameFa: "اینستاگرام", labelEn: "INSTAGRAM", category: "devices-social", glyph: "instagram", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "circle" },
  { id: "PCX-034", slug: "twitter", nameFa: "توییتر", labelEn: "TWITTER", category: "devices-social", glyph: "twitter", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "ticket" },
  { id: "PCX-035", slug: "x-network", nameFa: "ایکس", labelEn: "X", category: "devices-social", glyph: "xmark", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "rect" },
  { id: "PCX-036", slug: "landline", nameFa: "تلفن رومیزی", labelEn: "LANDLINE", category: "devices-social", glyph: "landline", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "roundrect" },
  { id: "PCX-037", slug: "ceremony-service", nameFa: "تشریفات", labelEn: "CEREMONY SERVICE", category: "hospitality-services", glyph: "ceremony", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "oval" },
  { id: "PCX-038", slug: "hotel", nameFa: "هتل", labelEn: "HOTEL", category: "hospitality-services", glyph: "hotel", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "circle" },
  { id: "PCX-039", slug: "hotel-management", nameFa: "هتلداری", labelEn: "HOTEL MANAGEMENT", category: "hospitality-services", glyph: "hotel-management", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "ticket" },
  { id: "PCX-040", slug: "parking", nameFa: "پارکینگ", labelEn: "PARKING", category: "hospitality-services", glyph: "parking", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "rect" },
  { id: "PCX-041", slug: "hotdog", nameFa: "هات‌داگ", labelEn: "HOT DOG", category: "food-drink", glyph: "hotdog", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "roundrect" },
  { id: "PCX-042", slug: "street-hotdog-shop", nameFa: "هات‌داگ‌فروشی خیابانی", labelEn: "HOT DOG STAND", category: "food-drink", glyph: "hotdog-stall", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "oval" },
  { id: "PCX-043", slug: "hamburger", nameFa: "همبرگر", labelEn: "HAMBURGER", category: "food-drink", glyph: "burger", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "circle" },
  { id: "PCX-044", slug: "doner-kebab", nameFa: "دونر کباب", labelEn: "DONER KEBAB", category: "food-drink", glyph: "doner", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "ticket" },
  { id: "PCX-045", slug: "koobideh-skewer", nameFa: "کباب کوبیده با سیخ", labelEn: "KOOBIDEH", category: "food-drink", glyph: "koobideh", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "rect" },
  { id: "PCX-046", slug: "mineral-water", nameFa: "آب معدنی", labelEn: "MINERAL WATER", category: "food-drink", glyph: "water-bottle", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "roundrect" },
  { id: "PCX-047", slug: "mug", nameFa: "ماگ", labelEn: "MUG", category: "food-drink", glyph: "mug", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "oval" },
  { id: "PCX-048", slug: "handled-glass", nameFa: "لیوان دسته‌دار", labelEn: "HANDLED GLASS", category: "food-drink", glyph: "handled-glass", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "circle" },
  { id: "PCX-049", slug: "travel-mug", nameFa: "تراول‌ماگ", labelEn: "TRAVEL MUG", category: "food-drink", glyph: "travel-mug", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "ticket" },
  { id: "PCX-050", slug: "abali-doogh", nameFa: "دوغ آبعلی", labelEn: "ABALI DOOGH", category: "food-drink", glyph: "doogh", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "rect" },
  { id: "PCX-051", slug: "coca-cola", nameFa: "کوکاکولا", labelEn: "COCA-COLA", category: "food-drink", glyph: "coke", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "roundrect" },
  { id: "PCX-052", slug: "delster", nameFa: "دلستر", labelEn: "DELSTER", category: "food-drink", glyph: "delster", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "oval" },
  { id: "PCX-053", slug: "pepsi", nameFa: "پپسی", labelEn: "PEPSI", category: "food-drink", glyph: "pepsi", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "circle" },
  { id: "PCX-054", slug: "family-yellow-soda", nameFa: "نوشابه خانواده زرد", labelEn: "FAMILY SODA", category: "food-drink", glyph: "family-soda", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "ticket" },
  { id: "PCX-055", slug: "first-aid-kit", nameFa: "جعبه کمک‌های اولیه", labelEn: "FIRST AID", category: "health-items", glyph: "first-aid", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "rect" },
  { id: "PCX-056", slug: "pills", nameFa: "قرص", labelEn: "PILLS", category: "health-items", glyph: "pills", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "roundrect" },
  { id: "PCX-057", slug: "medicine", nameFa: "دارو", labelEn: "MEDICINE", category: "health-items", glyph: "medicine", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "oval" },
  { id: "PCX-058", slug: "injection", nameFa: "آمپول", labelEn: "INJECTION", category: "health-items", glyph: "syringe", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "circle" },
  { id: "PCX-059", slug: "medicine-capsule", nameFa: "کپسول دارو", labelEn: "CAPSULE", category: "health-items", glyph: "capsule", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "ticket" },
  { id: "PCX-060", slug: "perfume", nameFa: "عطر", labelEn: "PERFUME", category: "personal-care", glyph: "perfume", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "rect" },
  { id: "PCX-061", slug: "cologne", nameFa: "ادکلن", labelEn: "COLOGNE", category: "personal-care", glyph: "cologne", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "roundrect" },
  { id: "PCX-062", slug: "body-splash", nameFa: "بادی اسپلش", labelEn: "BODY SPLASH", category: "personal-care", glyph: "body-spray", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "oval" },
  { id: "PCX-063", slug: "air-freshener", nameFa: "خوشبوکننده هوا", labelEn: "AIR FRESHENER", category: "personal-care", glyph: "air-freshener", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "circle" },
  { id: "PCX-064", slug: "slippers", nameFa: "دمپایی", labelEn: "SLIPPERS", category: "personal-care", glyph: "slippers", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "ticket" },
  { id: "PCX-065", slug: "sandals", nameFa: "صندل", labelEn: "SANDALS", category: "personal-care", glyph: "sandals", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "rect" },
  { id: "PCX-066", slug: "bank", nameFa: "بانک", labelEn: "BANK", category: "finance", glyph: "bank", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "roundrect" },
  { id: "PCX-067", slug: "limited-budget", nameFa: "فقیر", labelEn: "LIMITED BUDGET", category: "finance", glyph: "limited-wallet", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "oval" },
  { id: "PCX-068", slug: "wealth", nameFa: "پولدار", labelEn: "WEALTH", category: "finance", glyph: "wealth-wallet", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "circle" },
  { id: "PCX-069", slug: "buy-on-credit", nameFa: "نسیه (خرید)", labelEn: "BUY ON CREDIT", category: "finance", glyph: "credit-card", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "ticket" },
  { id: "PCX-070", slug: "cash", nameFa: "نقد", labelEn: "CASH", category: "finance", glyph: "cash", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "rect" },
  { id: "PCX-071", slug: "cash-payment", nameFa: "پرداخت نقد", labelEn: "CASH PAYMENT", category: "finance", glyph: "cash-payment", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "roundrect" },
  { id: "PCX-072", slug: "four-installments", nameFa: "پرداخت ۴ قسطه", labelEn: "4 INSTALLMENTS", category: "finance", glyph: "four-installments", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "oval" },
  { id: "PCX-073", slug: "credit-ledger", nameFa: "نسیه (ثبت حساب)", labelEn: "CREDIT LEDGER", category: "finance", glyph: "credit-ledger", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", stampShape: "circle" },
  { id: "PCX-074", slug: "debtor", nameFa: "بدهکار", labelEn: "DEBTOR", category: "finance", glyph: "debtor", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", stampShape: "ticket" },
  { id: "PCX-075", slug: "creditor", nameFa: "طلبکار", labelEn: "CREDITOR", category: "finance", glyph: "creditor", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", stampShape: "rect" },
  { id: "PCX-076", slug: "education", nameFa: "آموزش", labelEn: "EDUCATION", category: "home-learning", glyph: "education", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", stampShape: "roundrect" },
  { id: "PCX-077", slug: "wardrobe", nameFa: "کمد لباس", labelEn: "WARDROBE", category: "home-learning", glyph: "wardrobe", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", stampShape: "oval" },
  { id: "PCX-078", slug: "suitcase", nameFa: "چمدان", labelEn: "SUITCASE", category: "home-learning", glyph: "suitcase", variant: 1, variantStyle: "single", variantStyleFa: "طرح اصلی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", stampShape: "circle" },
] as const;

/** Look up a concept by id. Returns null for an unknown id. */
export function getConcept(id: string): ConceptDefinition | null {
  return CONCEPT_LIBRARY.find((c) => c.id === id) ?? null;
}

/** All concepts for a subject slug, ordered by variant. */
export function conceptsBySlug(slug: string): ConceptDefinition[] {
  return CONCEPT_LIBRARY.filter((c) => c.slug === slug).sort((a, b) => a.variant - b.variant);
}

/** All concepts in a category. */
export function conceptsByCategory(category: ConceptCategory): ConceptDefinition[] {
  return CONCEPT_LIBRARY.filter((c) => c.category === category);
}

/**
 * Pick a variant for a subject deterministically from a seed (e.g. a city name
 * or page number) so the same page/city always shows the same variant. Falls
 * back to the first variant when the slug has only one design.
 */
export function pickConceptVariant(slug: string, seed: string): ConceptDefinition | null {
  const variants = conceptsBySlug(slug);
  if (variants.length === 0) return null;
  if (variants.length === 1) return variants[0]!;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return variants[h % variants.length]!;
}

/** Public URL path for a concept's sticker SVG. */
export function conceptStickerSvgPath(id: string): string {
  return `/passport/v2/concepts/stickers/svg/${id}.svg`;
}

/** Public URL path for a concept's sticker PNG. */
export function conceptStickerPngPath(id: string): string {
  return `/passport/v2/concepts/stickers/png/${id}.png`;
}

/** Public URL path for a concept's stamp SVG. */
export function conceptStampSvgPath(id: string): string {
  return `/passport/v2/concepts/stamps/svg/${id}.svg`;
}

/** Public URL path for a concept's stamp PNG. */
export function conceptStampPngPath(id: string): string {
  return `/passport/v2/concepts/stamps/png/${id}.png`;
}
