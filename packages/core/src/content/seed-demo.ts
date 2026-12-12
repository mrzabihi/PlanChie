/**
 * Content vertical-slice demo seed — DEV MODE ONLY.
 *
 * Seeds the three curated surfaces the admin manages:
 *   - 7 categories (one per fixed World — D9)
 *   - 8 hero banners (the packaged brand hero slides)
 *   - 2 featured plans (pinned demo plans, honest editorial reasons)
 *
 * Everything is in-memory, explicitly «نمونه» content, wiped on process exit.
 * Idempotent: if the store already contains categories, it does nothing.
 */
import { devContentStore, isDevContentMode } from "./dev-store";
import type { ContentBannerView, ContentFeaturedView } from "./types";

/** The 7 fixed Worlds as admin-managed categories (kind "world"). */
const WORLD_CATEGORIES: Array<{ slug: string; title: string; blurb: string }> = [
  { slug: "آرامش", title: "آرامش", blurb: "سکوت، تنفس، بازیابی انرژی" },
  { slug: "ماجراجویی", title: "ماجراجویی", blurb: "هیجان، چالش، کشف تازه" },
  { slug: "اجتماعی", title: "اجتماعی", blurb: "دور هم جمع شدن، آدم‌های تازه" },
  { slug: "خلاقیت", title: "خلاقیت", blurb: "ساختن، ساختن، ساختن" },
  { slug: "فرهنگ", title: "فرهنگ", blurb: "هنر، تاریخ، روایت شهر" },
  { slug: "طبیعت", title: "طبیعت", blurb: "بیرون از دیوار، هوای آزاد" },
  { slug: "شبانه", title: "شبانه", blurb: "شهر بعد از تاریکی" },
];

/** The packaged brand hero slides (real brand content, not campaign data). */
const HERO_BANNERS: Array<Omit<ContentBannerView, "id" | "isActive" | "orderIndex">> = [
  {
    slotKey: "hero-nearby",
    title: "همین الان، این دور و بر چه خبره؟",
    lead: "پیاده‌ای یا با ماشین تو راهی؟ ببین همین حالا نزدیکت چه تجربه‌هایی در جریانه.",
    cta: "ببین چه خبره",
    href: "/discover?when=now",
    desktop: "/brand/hero/08-nearby-1536.webp",
    mobile: "/brand/hero/08-nearby-768.webp",
    alt: "نقشه تاشو با خودرو، رد پا، ساعت و نشانه‌های رویداد زنده",
  },
  {
    slotKey: "hero-idea",
    title: "یک فکر کوچک، یک پلن واقعی",
    lead: "تجربه‌های تازه رو کشف کن و از یک ایده‌ی ساده یک دورهمی واقعی بساز.",
    cta: "پلن بساز",
    href: "/plans/new",
    desktop: "/brand/hero/01-idea-1536.webp",
    mobile: "/brand/hero/01-idea-768.webp",
    alt: "کمپ کوچکی درون یک لامپ روشن با دو فنجان روی زیرانداز",
  },
  {
    slotKey: "hero-city",
    title: "وقت خوبِ بعدیت، یک گوشه‌ی شهر منتظرته",
    lead: "تجربه‌های شهر را بگرد و برای بعدی‌ات یک وقت تازه رزرو کن.",
    cta: "کشف تجربه‌ها",
    href: "/discover",
    desktop: "/brand/hero/02-city-1536.webp",
    mobile: "/brand/hero/02-city-768.webp",
    alt: "کافه‌ای روشن و برج میلاد در پس‌زمینه",
  },
  {
    slotKey: "hero-invitation",
    title: "دور هم بودن، از یک کارت دعوت شروع می‌شه",
    lead: "دوست‌هایت را خبر کن و با یک دعوت امن به جمع برسان.",
    cta: "گروه بساز",
    href: "/groups",
    desktop: "/brand/hero/04-invitation-1536.webp",
    mobile: "/brand/hero/04-invitation-768.webp",
    alt: "دعوت‌نامه قفل‌دار با کاراکترها",
  },
  {
    slotKey: "hero-five-steps",
    title: "پنج قدم تا یک پلن آماده‌ی دعوت",
    lead: "چه تجربه‌ای، چه زمانی، کجا، با کی و با چه هزینه‌ای؟ پیش‌نویست ذخیره می‌شود تا هر وقت ادامه بدهی.",
    cta: "شروع کن",
    href: "/plans/new",
    desktop: "/brand/hero/03-five-steps-1536.webp",
    mobile: "/brand/hero/03-five-steps-768.webp",
    alt: "دفتر برنامه‌ریزی با پنج نشانه تجربه، ساعت، مکان، همراه و هزینه",
  },
  {
    slotKey: "hero-same-path",
    title: "رفیق‌های هم‌مسیر، ایده‌های تازه",
    lead: "با آدم‌های هم‌علاقه آشنا شو و از تجربه‌هایشان ایده بگیر.",
    cta: "هم‌مسیرها را پیدا کن",
    href: "/discover",
    desktop: "/brand/hero/05-same-path-1536.webp",
    mobile: "/brand/hero/05-same-path-768.webp",
    alt: "کاراکترهایی که در یک مسیر با هم قدم می‌زنند",
  },
  {
    slotKey: "hero-passport",
    title: "گذرنامه‌ای که تجربه‌هات توش ثبت می‌شه",
    lead: "هر تجربه‌ات یک مُهر است. ردی که از روزها و آدم‌ها می‌ماند.",
    cta: "گذرنامه من",
    href: "/profile",
    desktop: "/brand/hero/06-passport-1536.webp",
    mobile: "/brand/hero/06-passport-768.webp",
    alt: "گذرنامه‌ی تجربه‌ها با مُهر و نشان",
  },
  {
    slotKey: "hero-host",
    title: "پلن پیدا کن و شرکت کن، یا خودت میزبان باش",
    lead: "یک تجربه رزرو کن، یا تجربه‌ی خودت را برای دیگران بچین.",
    cta: "میزبان شو",
    href: "/plans/new",
    desktop: "/brand/hero/07-host-1536.webp",
    mobile: "/brand/hero/07-host-768.webp",
    alt: "بلندگو با بلیت‌های موسیقی، کمپ و کافه و سکه‌های طلایی",
  },
];

/** Demo pins (stable discovery ids from demo-week) + honest reasons. */
const FEATURED_SEEDS: Array<Omit<ContentFeaturedView, "id" | "isActive">> = [
  {
    planId: "demo-0-فرهنگ",
    reason: "شعرخوانی زنده‌ی همین امشب — یک تجربهٔ فرهنگ نزدیک و بدون رزرو.",
    orderIndex: 0,
  },
  {
    planId: "demo-3-آرامش",
    reason: "یوگای غروب در پارک ملت — آرام، رایگان و نزدیک.",
    orderIndex: 1,
  },
];

export function seedContentDemo(): void {
  if (!isDevContentMode()) return;
  const s = devContentStore;
  // Idempotent: categories present means we seeded before.
  if (s.categories.size > 0) return;

  const now = Date.now();
  WORLD_CATEGORIES.forEach((w, i) => {
    s.categories.set(`cat_world_${i}`, {
      id: `cat_world_${i}`,
      slug: w.slug,
      title: w.title,
      blurb: w.blurb,
      world: w.slug,
      kind: "world",
      isActive: true,
      orderIndex: i,
      createdAt: now,
      updatedAt: now,
    });
  });

  HERO_BANNERS.forEach((b, i) => {
    s.banners.set(`bnr_hero_${i}`, {
      ...b,
      id: `bnr_hero_${i}`,
      isActive: true,
      orderIndex: i,
      createdAt: now,
      updatedAt: now,
    });
  });

  FEATURED_SEEDS.forEach((f, i) => {
    s.featured.set(`feat_demo_${i}`, {
      ...f,
      id: `feat_demo_${i}`,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  });
}
