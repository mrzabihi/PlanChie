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

/**
 * Five product concepts shown under the hero CTAs.
 *
 * These are INFORMATIONAL, not controls: they render as a semantic list of
 * non-interactive items (no link, no button, no click handler). Each carries a
 * transparent sticker that is decorative (empty alt) because the title and
 * description already convey the concept on their own.
 *
 * Every claim here is backed by a real capability:
 *   • now-or-later / online-or-in-person / private-or-group → plan creation axes
 *   • find-your-tribe → groups + interests
 *   • earn-from-hosting → paid plans (priceModel "paid" + amount + price tiers)
 * The earning line states a possibility, never a guaranteed income.
 */
export interface HeroFeature {
  id: string;
  title: string;
  description: string;
  /** Public path to the transparent sticker (decorative). */
  image: string;
}

export const HERO_FEATURES: HeroFeature[] = [
  {
    id: "plan-now-or-later",
    title: "پلن برای همین الان یا برای بعد",
    description: "هر وقت آماده‌ای برنامه‌ات را بساز",
    image: "/assets/illustrations/feature-stickers/plan-now-or-later.png",
  },
  {
    id: "online-or-in-person",
    title: "آنلاین یا حضوری",
    description: "شیوه دورهمی را خودت انتخاب کن",
    image: "/assets/illustrations/feature-stickers/online-or-in-person.png",
  },
  {
    id: "private-or-group",
    title: "خصوصی باشه یا گروهی",
    description: "جمع را متناسب با حال‌وهوایت بچین",
    image: "/assets/illustrations/feature-stickers/private-or-group.png",
  },
  {
    id: "find-your-tribe",
    title: "قبیله خودمون با افراد مثل خودمون",
    description: "با آدم‌های هم‌سلیقه برنامه بساز",
    image: "/assets/illustrations/feature-stickers/find-your-tribe.png",
  },
  {
    id: "earn-from-hosting",
    title: "درآمد هم میشه کسب کرد",
    description: "با میزبانی پلن‌های پولی امکان درآمدزایی داری",
    image: "/assets/illustrations/feature-stickers/earn-from-hosting.png",
  },
];
