/**
 * Central brand constants — the single source of truth for the PlanChie? name.
 *
 * Persian name uses the half-space (ZWNJ, U+200C) between پلن and چیه: «پلن‌چیه؟»
 * English name is exactly `PlanChie?`. Never hardcode these strings in components;
 * import from here so a rename can never drift.
 */

export const BRAND_NAME_FA = "پلن‌چیه؟" as const;
export const BRAND_NAME_EN = "PlanChie?" as const;
export const BRAND_TAGLINE_FA = "از یه کاری کنیم، یه پلن واقعی" as const;

/** Brand concept line (visual storytelling, not a product claim). */
export const BRAND_CONCEPT_FA =
  "دنیا بزرگه، اما یه پلن خوب می‌تونه فاصله‌ها رو کوتاه کنه و زمان رو برای چند لحظه نگه داره" as const;

/** Landing hero copy (owner-approved 2026-12-05). */
export const HERO_TITLE_FA = "یه فکر کوچیک، یه پلن واقعی" as const;
export const HERO_SUBTITLE_FA =
  "تجربه‌های تازه را کشف کن، با آدم‌های هم‌علاقه هماهنگ شو و از یک ایده‌ی ساده یک دورهمی واقعی بساز" as const;

/** Real, existing product capabilities — shown as hero micro-copy chips. */
export const HERO_CAPS: { label: string; href: string }[] = [
  { label: "از همین الان یا برای بعد", href: "/discover" },
  { label: "آنلاین یا حضوری", href: "/discover" },
  { label: "برای خودت یا دورهمی با دیگران", href: "/plans/new" },
];
