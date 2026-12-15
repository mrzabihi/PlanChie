/**
 * PlanChie Passport — the 30 multicolor experience stamp catalog (PC-001 … PC-030).
 *
 * Single typed source of truth for the stamp set, generated from the art pack
 * `apps/web/public/passport/v2/asset-catalog.json` (v2.0.0, multicolor). The
 * art files live under `apps/web/public/passport/v2/core-achievements/` and are
 * referenced by id.
 *
 * Art direction (owner directive 2026-12-15): minimal, clean, multicolor — simple
 * lines with a green / turquoise / terracotta / mustard / purple / berry palette.
 * Each stamp uses 1–3 palette colours but keeps lines and text legible; no heavy
 * 3-D, thick shadows or unnecessary fine detail. Every stamp carries the words
 * PLANCHIE · EXPERIENCE so it reads as an experience stamp, never a real visa or
 * state seal. The PlanChie traveler is a hidden micro-engraved signature.
 *
 * `inkHex` / `accentHex` / `accent2Hex` come from the catalog's `palette_hex`
 * (the authoritative colours — the legacy `ink_hex` field was stale).
 *
 * The machine predicate for each stamp lives in `conditions.ts`, mapped to real
 * project events — never invented data.
 */

export type StampShape = "circle" | "rect" | "oval" | "ticket" | "roundrect";

export interface StampDefinition {
  /** Stable, unique id `PC-001` … `PC-030`. */
  id: string;
  /** 1-based ordinal (matches the id number). */
  number: number;
  /** Persian display name. */
  nameFa: string;
  /** English title engraved on the stamp. */
  titleEn: string;
  /** Shape the SVG must follow. */
  shapeEn: StampShape;
  /** Persian shape label (from the catalog). */
  shapeFa: string;
  /** Human condition text (Persian) from the catalog. */
  conditionFa: string;
  /** Catalog category. */
  category: string;
  /** Palette name (pine / lagoon / terracotta / iris / saffron / berry). */
  palette: string;
  /** Primary ink colour (palette_hex.ink). */
  inkHex: string;
  /** Accent colour (palette_hex.accent). */
  accentHex: string;
  /** Second accent colour (palette_hex.accent2). */
  accent2Hex: string;
  /** Icon glyph name (compass, notes, …). */
  iconGlyph: string;
  /** Whether the condition requires a verified attendance (check-in). */
  requiresVerifiedAttendance: boolean;
}

/** The 30 stamps, in catalog order. */
export const STAMP_CATALOG: readonly StampDefinition[] = [
  { id: "PC-001", number: 1, nameFa: "اولین ورود", titleEn: "FIRST ENTRY", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "تکمیل ثبت‌نام و ورود اولیه", category: "شروع و وفاداری", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", iconGlyph: "compass", requiresVerifiedAttendance: false },
  { id: "PC-002", number: 2, nameFa: "مسافر تازه‌وارد", titleEn: "NEW TRAVELER", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "تکمیل اطلاعات اصلی پروفایل", category: "شروع و وفاداری", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", iconGlyph: "suitcase", requiresVerifiedAttendance: false },
  { id: "PC-003", number: 3, nameFa: "یک هفته در مسیر", titleEn: "ONE WEEK ON ROUTE", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "گذشت یک هفته از عضویت و حداقل یک فعالیت", category: "شروع و وفاداری", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", iconGlyph: "calendar", requiresVerifiedAttendance: false },
  { id: "PC-004", number: 4, nameFa: "یک ماه همراه", titleEn: "ONE MONTH TOGETHER", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "گذشت یک ماه از عضویت و مشارکت در حداقل دو پلن", category: "شروع و وفاداری", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", iconGlyph: "calendar", requiresVerifiedAttendance: true },
  { id: "PC-005", number: 5, nameFa: "شروع خاطره‌سازی", titleEn: "FIRST MEMORY", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "اولین ثبت‌نام موفق در یک پلن", category: "شروع و وفاداری", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", iconGlyph: "ticket", requiresVerifiedAttendance: false },
  { id: "PC-006", number: 6, nameFa: "بازگشت دوباره", titleEn: "RETURNING ROUTE", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "مشارکت در دو هفته متفاوت", category: "شروع و وفاداری", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", iconGlyph: "route", requiresVerifiedAttendance: true },
  { id: "PC-007", number: 7, nameFa: "آخر هفته‌گرد", titleEn: "WEEKEND TRAVELER", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "حضور در دو پلن در روزهای آخر هفته", category: "شروع و وفاداری", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", iconGlyph: "calendar", requiresVerifiedAttendance: true },
  { id: "PC-008", number: 8, nameFa: "صبح‌گرد", titleEn: "MORNING ROUTE", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "شرکت در یک پلن صبحگاهی", category: "شروع و وفاداری", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", iconGlyph: "sunrise", requiresVerifiedAttendance: true },
  { id: "PC-009", number: 9, nameFa: "شب‌گرد", titleEn: "NIGHT ROUTE", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "شرکت در یک پلن شبانه", category: "شروع و وفاداری", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", iconGlyph: "moon", requiresVerifiedAttendance: true },
  { id: "PC-010", number: 10, nameFa: "پاسپورت فعال", titleEn: "ACTIVE PASSPORT", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "ثبت پنج تجربه معتبر", category: "شروع و وفاداری", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", iconGlyph: "suitcase", requiresVerifiedAttendance: false },
  { id: "PC-011", number: 11, nameFa: "طبیعت‌دوست", titleEn: "NATURE PASS", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "شرکت در اولین پلن طبیعت‌گردی", category: "تجربه و ماجراجویی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", iconGlyph: "nature", requiresVerifiedAttendance: true },
  { id: "PC-012", number: 12, nameFa: "کافه‌گرد", titleEn: "CAFE EXPLORER", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "حضور در دو پلن کافه‌ای", category: "تجربه و ماجراجویی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", iconGlyph: "mug", requiresVerifiedAttendance: true },
  { id: "PC-013", number: 13, nameFa: "شکم‌گرد", titleEn: "FOOD JOURNEY", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "شرکت در یک تجربه غذایی", category: "تجربه و ماجراجویی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", iconGlyph: "burger", requiresVerifiedAttendance: true },
  { id: "PC-014", number: 14, nameFa: "سینمادوست", titleEn: "CINEMA VISITOR", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "شرکت در یک پلن سینمایی", category: "تجربه و ماجراجویی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", iconGlyph: "cinema", requiresVerifiedAttendance: true },
  { id: "PC-015", number: 15, nameFa: "اهل هنر", titleEn: "CULTURE PASS", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "شرکت در یک تجربه هنری یا فرهنگی", category: "تجربه و ماجراجویی", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", iconGlyph: "designer", requiresVerifiedAttendance: true },
  { id: "PC-016", number: 16, nameFa: "کوه‌پیمای تازه‌کار", titleEn: "FIRST SUMMIT", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "شرکت در یک برنامه کوه‌پیمایی", category: "تجربه و ماجراجویی", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", iconGlyph: "mountain", requiresVerifiedAttendance: true },
  { id: "PC-017", number: 17, nameFa: "جاده‌دوست", titleEn: "ROAD COMPANION", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "شرکت در اولین سفر یا تور گروهی", category: "تجربه و ماجراجویی", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", iconGlyph: "route", requiresVerifiedAttendance: true },
  { id: "PC-018", number: 18, nameFa: "چهار فصل در انتظار", titleEn: "TWO WORLDS", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "تجربه دو دسته فعالیت متفاوت", category: "تجربه و ماجراجویی", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", iconGlyph: "world-globe", requiresVerifiedAttendance: false },
  { id: "PC-019", number: 19, nameFa: "مسیر ناشناخته", titleEn: "UNKNOWN ROUTE", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "شرکت در یک دسته فعالیت که قبلاً تجربه نکرده است", category: "تجربه و ماجراجویی", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", iconGlyph: "compass", requiresVerifiedAttendance: true },
  { id: "PC-020", number: 20, nameFa: "طلوع‌تماشا", titleEn: "DAWN OBSERVER", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "حضور در یک برنامه طلوع آفتاب یا طبیعت صبحگاهی", category: "تجربه و ماجراجویی", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", iconGlyph: "sunrise", requiresVerifiedAttendance: true },
  { id: "PC-021", number: 21, nameFa: "اولین جمع", titleEn: "FIRST ASSEMBLY", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "عضویت در اولین گروه", category: "دوستی و اجتماع", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", iconGlyph: "dance", requiresVerifiedAttendance: false },
  { id: "PC-022", number: 22, nameFa: "گروه‌گرد", titleEn: "GROUP MEMBER", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "عضویت در سه گروه", category: "دوستی و اجتماع", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", iconGlyph: "dance", requiresVerifiedAttendance: false },
  { id: "PC-023", number: 23, nameFa: "هم‌مسیر", titleEn: "COMPANION PASS", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "شرکت در دو پلن همراه با یک دوست", category: "دوستی و اجتماع", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", iconGlyph: "dance", requiresVerifiedAttendance: true },
  { id: "PC-024", number: 24, nameFa: "رفیق تازه", titleEn: "NEW COMPANY", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "شرکت در یک پلن گروهی با افراد جدید", category: "دوستی و اجتماع", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", iconGlyph: "dance", requiresVerifiedAttendance: true },
  { id: "PC-025", number: 25, nameFa: "خاطره‌ساز", titleEn: "MOMENT ARCHIVE", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "ثبت یک خاطره یا تصویر از یک تجربه", category: "دوستی و اجتماع", palette: "pine", inkHex: "#176B58", accentHex: "#D9A441", accent2Hex: "#4AA6A0", iconGlyph: "instagram", requiresVerifiedAttendance: false },
  { id: "PC-026", number: 26, nameFa: "جمع‌دوست", titleEn: "SOCIAL ROUTE", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "مشارکت در سه پلن گروهی", category: "دوستی و اجتماع", palette: "lagoon", inkHex: "#167792", accentHex: "#E87562", accent2Hex: "#E1B34F", iconGlyph: "dance", requiresVerifiedAttendance: true },
  { id: "PC-027", number: 27, nameFa: "اولین میزبانی", titleEn: "FIRST HOST", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "ساخت و انتشار اولین پلن", category: "دوستی و اجتماع", palette: "terracotta", inkHex: "#A94F46", accentHex: "#2B8276", accent2Hex: "#E1AA50", iconGlyph: "hotel", requiresVerifiedAttendance: false },
  { id: "PC-028", number: 28, nameFa: "پلن‌ساز", titleEn: "PLAN CREATOR", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "ساخت و انتشار سه پلن", category: "دوستی و اجتماع", palette: "iris", inkHex: "#66558D", accentHex: "#E1A747", accent2Hex: "#4E9B91", iconGlyph: "product-manager", requiresVerifiedAttendance: false },
  { id: "PC-029", number: 29, nameFa: "میزبان خوش‌قول", titleEn: "TRUSTED HOST", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "برگزاری موفق دو پلن", category: "دوستی و اجتماع", palette: "saffron", inkHex: "#A87522", accentHex: "#287A69", accent2Hex: "#D8665C", iconGlyph: "hotel-management", requiresVerifiedAttendance: false },
  { id: "PC-030", number: 30, nameFa: "صدای تجربه", titleEn: "FIELD NOTES", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "ثبت سه بازخورد معتبر برای پلن‌های تجربه‌شده", category: "دوستی و اجتماع", palette: "berry", inkHex: "#8A4F69", accentHex: "#238B89", accent2Hex: "#D49A3D", iconGlyph: "notes", requiresVerifiedAttendance: false },
] as const;

/** Look up a stamp by id. Returns null for an unknown id. */
export function getStamp(id: string): StampDefinition | null {
  return STAMP_CATALOG.find((s) => s.id === id) ?? null;
}

/** Public URL path for a stamp's SVG template (served from /public). */
export function stampSvgPath(id: string): string {
  return `/passport/v2/core-achievements/stamps/svg/${id}.svg`;
}

/** Public URL path for a stamp's PNG fallback. */
export function stampPngPath(id: string): string {
  return `/passport/v2/core-achievements/stamps/png/${id}.png`;
}

/** Public URL path for a stamp's decorative sticker (separate layer). */
export function stampStickerSvgPath(id: string): string {
  return `/passport/v2/core-achievements/stickers/svg/${id}.svg`;
}

/** Public URL path for a stamp's decorative sticker PNG. */
export function stampStickerPngPath(id: string): string {
  return `/passport/v2/core-achievements/stickers/png/${id}.png`;
}

/** Max stamps per passport page (owner directive: exactly ≤ 10). */
export const STAMPS_PER_PAGE = 10;
