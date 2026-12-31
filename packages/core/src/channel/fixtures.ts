/**
 * Legacy sample-group fixtures (directive §4).
 *
 * These six groups used to be a hardcoded `SAMPLE_GROUPS` array inside
 * `apps/web/src/app/(product)/groups/page.tsx` — invisible to the admin panel.
 * They now live here as importable fixtures with a stable external id so the
 * fixture-import pipeline can turn them into real, manageable Channel records.
 *
 * The member counts are NOT imported: a fabricated member count would violate
 * non-negotiable #5. The card shows the real (zero) count until real members
 * join.
 */

export interface SampleGroupFixture {
  /** Stable external id — never derived from the name. */
  externalId: string;
  /** Canonical handle (unique in the channel store). */
  handle: string;
  name: string;
  blurb: string;
  world: string;
}

export const SAMPLE_GROUP_FIXTURES: SampleGroupFixture[] = [
  { externalId: "g1", handle: "sobhhaye-aram", name: "صبح‌های آرام", blurb: "کافه، کتاب و سکوت صبحگاهی", world: "آرامش" },
  { externalId: "g2", handle: "shabgardhaye-tehran", name: "شب‌گردهای تهران", blurb: "شهر بعد از تاریکی", world: "شبانه" },
  { externalId: "g3", handle: "dastsazha", name: "دست‌سازها", blurb: "سفال، چوب و ساختن با دست", world: "خلاقیت" },
  { externalId: "g4", handle: "kooh-va-masir", name: "کوه و مسیر", blurb: "صعودهای سبک آخر هفته", world: "ماجراجویی" },
  { externalId: "g5", handle: "tabiatgardha", name: "طبیعت‌گردها", blurb: "پیاده‌روی و هوای آزاد", world: "طبیعت" },
  { externalId: "g6", handle: "shab-sher", name: "شب شعر", blurb: "خواندن و شنیدن", world: "فرهنگ" },
];
