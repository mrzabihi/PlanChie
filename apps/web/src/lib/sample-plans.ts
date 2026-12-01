/**
 * DEMO DATA — clearly labeled, never presented as real.
 *
 * PlanChie's non-negotiable #5 forbids fabricated places, prices, times,
 * capacities, photos, events, or reviews. Until the real catalog + host Plans
 * exist (R2+), the Discover and landing surfaces render this explicitly-marked
 * sample set so the UI can be evaluated. Every consumer MUST show the
 * "نمونه / نمایشی" banner and must not link these to real booking.
 *
 * `isSample: true` is the guard: any code path that would treat a plan as real
 * (publish, checkout, share-as-live) must reject sample plans.
 */
export interface SamplePlan {
  id: string;
  title: string;
  world: string;
  summary: string;
  /** Free-form, illustrative only. */
  priceLabel: string;
  capacityLabel: string;
  hostLabel: string;
  /** Delivery mode axis. */
  deliveryMode: "onsite" | "online" | "hybrid";
  /** Visibility axis. */
  visibility: "public" | "private" | "invite_only";
  isSample: true;
}

export const SAMPLE_PLANS: SamplePlan[] = [
  {
    id: "sample-1",
    title: "صبحانه‌ی آرام در یک کافه‌ی قدیمی",
    world: "آرامش",
    summary: "یک صبح بی‌عجله، قهوه و کتاب. برای کسانی که به سکوت نیاز دارند.",
    priceLabel: "رایگان",
    capacityLabel: "۸ نفر",
    hostLabel: "میزبان نمونه",
    deliveryMode: "onsite",
    visibility: "public",
    isSample: true,
  },
  {
    id: "sample-2",
    title: "پیاده‌روی شبانه در دل شهر",
    world: "شبانه",
    summary: "مسیر کوتاه، نور و روایت. شهر بعد از تاریکی شکل دیگری دارد.",
    priceLabel: "رایگان",
    capacityLabel: "۱۲ نفر",
    hostLabel: "میزبان نمونه",
    deliveryMode: "onsite",
    visibility: "public",
    isSample: true,
  },
  {
    id: "sample-3",
    title: "کارگاه کوچک سفال",
    world: "خلاقیت",
    summary: "با دست‌های خودت چیزی بساز. مناسب مبتدی‌ها.",
    priceLabel: "پرداختی",
    capacityLabel: "۶ نفر",
    hostLabel: "میزبان نمونه",
    deliveryMode: "onsite",
    visibility: "public",
    isSample: true,
  },
  {
    id: "sample-4",
    title: "گشت طبیعت‌گردی نیم‌روزه",
    world: "طبیعت",
    summary: "هوای آزاد، پیاده‌روی سبک و یک میان‌وعده‌ی ساده.",
    priceLabel: "رایگان",
    capacityLabel: "۱۵ نفر",
    hostLabel: "میزبان نمونه",
    deliveryMode: "onsite",
    visibility: "public",
    isSample: true,
  },
  {
    id: "sample-5",
    title: "شب شعر و داستان کوتاه",
    world: "فرهنگ",
    summary: "خواندن، شنیدن و گفت‌وگو. فضای گرم و کوچک.",
    priceLabel: "رایگان",
    capacityLabel: "۱۰ نفر",
    hostLabel: "میزبان نمونه",
    deliveryMode: "hybrid",
    visibility: "public",
    isSample: true,
  },
  {
    id: "sample-6",
    title: "بازی گروهی و آشنایی",
    world: "اجتماعی",
    summary: "برای آدم‌هایی که می‌خواهند دور هم جمع شوند و آشنا شوند.",
    priceLabel: "رایگان",
    capacityLabel: "ظرفیت نامحدود",
    hostLabel: "میزبان نمونه",
    deliveryMode: "onsite",
    visibility: "public",
    isSample: true,
  },
  {
    id: "sample-7",
    title: "صعود سبک آخر هفته",
    world: "ماجراجویی",
    summary: "یک مسیر کوتاه برای تجربه‌ی هیجان با همراهی گروه.",
    priceLabel: "پرداختی",
    capacityLabel: "۸ نفر",
    hostLabel: "میزبان نمونه",
    deliveryMode: "onsite",
    visibility: "public",
    isSample: true,
  },
  {
    id: "sample-8",
    title: "جلسه‌ی آنلاین تمرکز و مدیتیشن",
    world: "آرامش",
    summary: "از خانه، با یک راهنمای ساده. دوربین اختیاری.",
    priceLabel: "رایگان",
    capacityLabel: "ظرفیت نامحدود",
    hostLabel: "میزبان نمونه",
    deliveryMode: "online",
    visibility: "public",
    isSample: true,
  },
  {
    // Private sample: demonstrates the privacy gate. It must NEVER appear in
    // public listings and its content must not render on a bare public link.
    id: "sample-private-1",
    title: "دورهمی خصوصی دوستان",
    world: "اجتماعی",
    summary: "یک پلن دعوت‌نامه‌ای برای دوستان نزدیک.",
    priceLabel: "رایگان",
    capacityLabel: "۶ نفر",
    hostLabel: "میزبان نمونه",
    deliveryMode: "onsite",
    visibility: "private",
    isSample: true,
  },
];

/** Plans safe to show on public surfaces (landing, discover, sitemap). */
export const PUBLIC_SAMPLE_PLANS: SamplePlan[] = SAMPLE_PLANS.filter(
  (p) => p.visibility === "public",
);

export const DELIVERY_LABEL: Record<SamplePlan["deliveryMode"], string> = {
  onsite: "حضوری",
  online: "آنلاین",
  hybrid: "ترکیبی",
};
