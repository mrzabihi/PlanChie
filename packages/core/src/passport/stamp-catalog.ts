/**
 * PlanChie Passport — the 30 vintage stamp catalog (PC-001 … PC-030).
 *
 * This is the single typed source of truth for the stamp set. It mirrors
 * `apps/web/public/passport/stamp-catalog.json` (the art pack's catalog) but is
 * the shape the domain reasons about. The art files themselves live under
 * `apps/web/public/passport/stamps/{svg,png}` and are referenced by id.
 *
 * Art direction (owner directive 2026-12-14): every stamp is a real, old
 * passport/customs/post stamp — fine engraving, single-colour ink (black /
 * charcoal / very dark brown), incomplete-print texture, controlled wear. No
 * colour stickers, cartoon faces, gradients, 3-D shadows or fantasy icons. The
 * PlanChie traveler (beanie + backpack) is a hidden micro-engraved signature in
 * every stamp, never a standalone illustration.
 *
 * The `conditionFa` text is the human condition from the catalog. The actual
 * machine predicate for each stamp lives in `conditions.ts`, mapped to real
 * project events — never invented data.
 */

export type StampShape = "circle" | "rect" | "oval";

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
  /** Single-colour ink hex (black / charcoal / dark brown). */
  inkHex: string;
  /** Whether the condition requires a verified attendance (check-in). */
  requiresVerifiedAttendance: boolean;
}

/** The 30 stamps, in catalog order. */
export const STAMP_CATALOG: readonly StampDefinition[] = [
  { id: "PC-001", number: 1, nameFa: "اولین ورود", titleEn: "FIRST ENTRY", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "تکمیل ثبت‌نام و ورود اولیه", category: "شروع و وفاداری", inkHex: "#272723", requiresVerifiedAttendance: false },
  { id: "PC-002", number: 2, nameFa: "مسافر تازه‌وارد", titleEn: "NEW TRAVELER", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "تکمیل اطلاعات اصلی پروفایل", category: "شروع و وفاداری", inkHex: "#4B382D", requiresVerifiedAttendance: false },
  { id: "PC-003", number: 3, nameFa: "یک هفته در مسیر", titleEn: "ONE WEEK ON ROUTE", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "گذشت یک هفته از عضویت و حداقل یک فعالیت", category: "شروع و وفاداری", inkHex: "#454542", requiresVerifiedAttendance: false },
  { id: "PC-004", number: 4, nameFa: "یک ماه با هم", titleEn: "ONE MONTH TOGETHER", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "گذشت یک ماه از عضویت و مشارکت در حداقل دو پلن", category: "شروع و وفاداری", inkHex: "#272723", requiresVerifiedAttendance: false },
  { id: "PC-005", number: 5, nameFa: "اولین خاطره", titleEn: "FIRST MEMORY", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "اولین ثبت‌نام موفق در یک پلن", category: "شروع و وفاداری", inkHex: "#4B382D", requiresVerifiedAttendance: false },
  { id: "PC-006", number: 6, nameFa: "مسیر بازگشت", titleEn: "RETURNING ROUTE", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "مشارکت در دو هفته متفاوت", category: "تجربه و ماجراجویی", inkHex: "#454542", requiresVerifiedAttendance: true },
  { id: "PC-007", number: 7, nameFa: "مسافر آخر هفته", titleEn: "WEEKEND TRAVELER", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "حضور در دو پلن در روزهای آخر هفته", category: "تجربه و ماجراجویی", inkHex: "#272723", requiresVerifiedAttendance: true },
  { id: "PC-008", number: 8, nameFa: "مسیر صبحگاهی", titleEn: "MORNING ROUTE", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "شرکت در یک پلن صبحگاهی", category: "تجربه و ماجراجویی", inkHex: "#4B382D", requiresVerifiedAttendance: true },
  { id: "PC-009", number: 9, nameFa: "مسیر شبانه", titleEn: "NIGHT ROUTE", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "شرکت در یک پلن شبانه", category: "تجربه و ماجراجویی", inkHex: "#454542", requiresVerifiedAttendance: true },
  { id: "PC-010", number: 10, nameFa: "گذرنامهٔ فعال", titleEn: "ACTIVE PASSPORT", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "ثبت پنج تجربه معتبر", category: "تجربه و ماجراجویی", inkHex: "#272723", requiresVerifiedAttendance: true },
  { id: "PC-011", number: 11, nameFa: "بلیت طبیعت", titleEn: "NATURE PASS", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "شرکت در اولین پلن طبیعت‌گردی", category: "تجربه و ماجراجویی", inkHex: "#4B382D", requiresVerifiedAttendance: true },
  { id: "PC-012", number: 12, nameFa: "کاوشگر کافه", titleEn: "CAFE EXPLORER", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "حضور در دو پلن کافه‌ای", category: "تجربه و ماجراجویی", inkHex: "#454542", requiresVerifiedAttendance: true },
  { id: "PC-013", number: 13, nameFa: "سفر غذا", titleEn: "FOOD JOURNEY", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "شرکت در یک تجربه غذایی", category: "تجربه و ماجراجویی", inkHex: "#272723", requiresVerifiedAttendance: true },
  { id: "PC-014", number: 14, nameFa: "تماشاگر سینما", titleEn: "CINEMA VISITOR", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "شرکت در یک پلن سینمایی", category: "تجربه و ماجراجویی", inkHex: "#4B382D", requiresVerifiedAttendance: true },
  { id: "PC-015", number: 15, nameFa: "بلیت فرهنگ", titleEn: "CULTURE PASS", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "شرکت در یک تجربه هنری یا فرهنگی", category: "تجربه و ماجراجویی", inkHex: "#454542", requiresVerifiedAttendance: true },
  { id: "PC-016", number: 16, nameFa: "اولین قله", titleEn: "FIRST SUMMIT", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "شرکت در یک برنامه کوه‌پیمایی", category: "تجربه و ماجراجویی", inkHex: "#272723", requiresVerifiedAttendance: true },
  { id: "PC-017", number: 17, nameFa: "همسفر جاده", titleEn: "ROAD COMPANION", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "شرکت در اولین سفر یا تور گروهی", category: "تجربه و ماجراجویی", inkHex: "#4B382D", requiresVerifiedAttendance: true },
  { id: "PC-018", number: 18, nameFa: "دو دنیا", titleEn: "TWO WORLDS", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "تجربه دو دسته فعالیت متفاوت", category: "تجربه و ماجراجویی", inkHex: "#454542", requiresVerifiedAttendance: true },
  { id: "PC-019", number: 19, nameFa: "مسیر ناشناخته", titleEn: "UNKNOWN ROUTE", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "شرکت در یک دسته فعالیت که قبلاً تجربه نکرده است", category: "تجربه و ماجراجویی", inkHex: "#272723", requiresVerifiedAttendance: true },
  { id: "PC-020", number: 20, nameFa: "تماشاگر طلوع", titleEn: "DAWN OBSERVER", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "حضور در یک برنامه طلوع آفتاب یا طبیعت صبحگاهی", category: "تجربه و ماجراجویی", inkHex: "#4B382D", requiresVerifiedAttendance: true },
  { id: "PC-021", number: 21, nameFa: "اولین گردهمایی", titleEn: "FIRST ASSEMBLY", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "عضویت در اولین گروه", category: "دوستی و اجتماع", inkHex: "#454542", requiresVerifiedAttendance: false },
  { id: "PC-022", number: 22, nameFa: "عضو گروه", titleEn: "GROUP MEMBER", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "عضویت در سه گروه", category: "دوستی و اجتماع", inkHex: "#272723", requiresVerifiedAttendance: false },
  { id: "PC-023", number: 23, nameFa: "بلیت همراه", titleEn: "COMPANION PASS", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "شرکت در دو پلن همراه با یک دوست", category: "دوستی و اجتماع", inkHex: "#4B382D", requiresVerifiedAttendance: true },
  { id: "PC-024", number: 24, nameFa: "همراه تازه", titleEn: "NEW COMPANY", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "شرکت در یک پلن گروهی با افراد جدید", category: "دوستی و اجتماع", inkHex: "#454542", requiresVerifiedAttendance: true },
  { id: "PC-025", number: 25, nameFa: "آرشیو لحظه", titleEn: "MOMENT ARCHIVE", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "ثبت یک خاطره یا تصویر از یک تجربه", category: "دوستی و اجتماع", inkHex: "#272723", requiresVerifiedAttendance: false },
  { id: "PC-026", number: 26, nameFa: "مسیر اجتماعی", titleEn: "SOCIAL ROUTE", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "مشارکت در سه پلن گروهی", category: "دوستی و اجتماع", inkHex: "#4B382D", requiresVerifiedAttendance: true },
  { id: "PC-027", number: 27, nameFa: "اولین میزبان", titleEn: "FIRST HOST", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "ساخت و انتشار اولین پلن", category: "دوستی و اجتماع", inkHex: "#454542", requiresVerifiedAttendance: false },
  { id: "PC-028", number: 28, nameFa: "سازندهٔ پلن", titleEn: "PLAN CREATOR", shapeEn: "rect", shapeFa: "مستطیلی", conditionFa: "ساخت و انتشار سه پلن", category: "دوستی و اجتماع", inkHex: "#272723", requiresVerifiedAttendance: false },
  { id: "PC-029", number: 29, nameFa: "میزبان مورد اعتماد", titleEn: "TRUSTED HOST", shapeEn: "oval", shapeFa: "بیضی", conditionFa: "برگزاری موفق دو پلن", category: "دوستی و اجتماع", inkHex: "#4B382D", requiresVerifiedAttendance: false },
  { id: "PC-030", number: 30, nameFa: "یادداشت‌های میدان", titleEn: "FIELD NOTES", shapeEn: "circle", shapeFa: "دایره‌ای", conditionFa: "ثبت سه بازخورد معتبر برای پلن‌های تجربه‌شده", category: "دوستی و اجتماع", inkHex: "#454542", requiresVerifiedAttendance: false },
] as const;

/** Look up a stamp by id. Returns null for an unknown id. */
export function getStamp(id: string): StampDefinition | null {
  return STAMP_CATALOG.find((s) => s.id === id) ?? null;
}

/** Public URL path for a stamp's SVG template (served from /public). */
export function stampSvgPath(id: string): string {
  return `/passport/stamps/svg/${id}.svg`;
}

/** Public URL path for a stamp's small PNG fallback. */
export function stampPngSmallPath(id: string): string {
  return `/passport/stamps/png/small/${id}.png`;
}

/** Public URL path for a stamp's large PNG fallback. */
export function stampPngLargePath(id: string): string {
  return `/passport/stamps/png/large/${id}.png`;
}

/** Max stamps per passport page (owner directive: exactly ≤ 10). */
export const STAMPS_PER_PAGE = 10;
