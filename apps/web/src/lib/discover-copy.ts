/**
 * Discover page copy — the single source of truth (brief §13).
 *
 * Every entry is typed `sentence` (must end with `.` or `؟`) or `label`
 * (must NOT end with `.`). The writing rules are enforced by
 * `discover-copy.test.ts` — add copy here and the test catches any bad
 * punctuation, dashes, or space-instead-of-half-space mistakes.
 */

export type CopyKind = "sentence" | "label";

const copy = {
  // ── page / hero ──────────────────────────────────────────────
  h1: { kind: "label", fa: "کشف تجربه‌ها" },
  hero_sub: {
    kind: "sentence",
    fa: "بین هفت جهان تجربه بگرد؛ حتی بدون ثبت‌نام می‌توانی ببینی؛ برای ساختن پلن یا خرید، وارد شو",
  },

  // ── search ───────────────────────────────────────────────────
  search_placeholder: { kind: "label", fa: "جست‌وجو در تجربه‌ها، پلن‌ها و گروه‌ها" },
  scope_all: { kind: "label", fa: "همه" },
  scope_experiences: { kind: "label", fa: "تجربه‌ها" },
  scope_plans: { kind: "label", fa: "پلن‌ها" },
  scope_groups: { kind: "label", fa: "گروه‌ها" },
  scope_channels: { kind: "label", fa: "کانال‌ها" },
  scope_topics: { kind: "label", fa: "موضوع‌ها" },
  scope_people: { kind: "label", fa: "افراد" },
  scope_magazine: { kind: "label", fa: "مجله" },
  search_show_all: { kind: "label", fa: "نمایش همه" },
  search_no_results: { kind: "label", fa: "نتیجه‌ای پیدا نشد" },
  search_error: { kind: "label", fa: "جست‌وجو انجام نشد؛ دوباره تلاش کن" },
  search_rate_limited: { kind: "label", fa: "درخواست‌ها زیاد شد؛ کمی صبر کن و دوباره تلاش کن" },
  search_load_more: { kind: "label", fa: "نتایج بیشتر" },
  search_loading_more: { kind: "label", fa: "در حال بارگذاری…" },

  // ── filters ──────────────────────────────────────────────────
  filter_time: { kind: "label", fa: "زمان" },
  filter_date: { kind: "label", fa: "تاریخ" },
  filter_hour: { kind: "label", fa: "ساعت" },
  filter_destination: { kind: "label", fa: "مقصد" },
  filter_world: { kind: "label", fa: "جهان" },
  filter_format: { kind: "label", fa: "نوع برنامه" },
  filter_price: { kind: "label", fa: "قیمت" },
  filter_sort: { kind: "label", fa: "ترتیب" },
  filter_more: { kind: "label", fa: "بیشتر" },
  sort_soonest: { kind: "label", fa: "نزدیک‌ترین زمان" },
  sort_distance: { kind: "label", fa: "نزدیک‌ترین مکان" },
  sort_recommended: { kind: "label", fa: "پیشنهاد برای تو" },
  when_all: { kind: "label", fa: "همه" },
  when_now: { kind: "label", fa: "الان" },
  when_tonight: { kind: "label", fa: "امشب" },
  when_this_week: { kind: "label", fa: "این هفته" },
  when_weekend: { kind: "label", fa: "این آخر هفته" },
  when_soon: { kind: "label", fa: "به‌زودی" },
  world_calm: { kind: "label", fa: "آرامش" },
  world_adventure: { kind: "label", fa: "ماجراجویی" },
  world_social: { kind: "label", fa: "اجتماعی" },
  world_creative: { kind: "label", fa: "خلاقیت" },
  world_culture: { kind: "label", fa: "فرهنگ" },
  world_nature: { kind: "label", fa: "طبیعت" },
  world_night: { kind: "label", fa: "شبانه" },
  format_all: { kind: "label", fa: "همه" },
  format_in_person: { kind: "label", fa: "حضوری" },
  format_online: { kind: "label", fa: "آنلاین" },
  format_hybrid: { kind: "label", fa: "ترکیبی" },
  price_all: { kind: "label", fa: "همه" },
  price_free: { kind: "label", fa: "رایگان" },
  price_paid: { kind: "label", fa: "پرداختی" },
  ticket_has: { kind: "label", fa: "بلیت دارد" },
  ticket_none: { kind: "label", fa: "بلیت ندارد" },
  ticket_optional: { kind: "label", fa: "پرداخت اختیاری" },
  apply_filters: { kind: "label", fa: "نمایش {count} تجربه" },
  clear_all: { kind: "label", fa: "پاک کردن همه" },
  clear_filters: { kind: "label", fa: "پاک کردن فیلترها" },
  results_count: { kind: "label", fa: "{count} تجربه" },
  view_cards: { kind: "label", fa: "کارتی" },
  view_map: { kind: "label", fa: "نقشه" },

  // ── surprise ─────────────────────────────────────────────────
  surprise_title: { kind: "label", fa: "غافلگیرم کن" },
  surprise_sub: { kind: "sentence", fa: "یک انتخاب غیرمنتظره بر اساس فیلترهایت" },
  surprise_result: { kind: "sentence", fa: "این را برایت انتخاب کردم" },
  surprise_again: { kind: "label", fa: "یکی دیگر" },

  // ── recommender ──────────────────────────────────────────────
  recommend_title: { kind: "label", fa: "پیشنهاد برای تو" },
  recommend_why: { kind: "label", fa: "چرا این پیشنهاد؟" },
  recommend_explain: {
    kind: "sentence",
    fa: "این تجربه را بر اساس علاقه‌هایت و تجربه‌هایی که دیدی انتخاب کردیم",
  },
  recommend_dismiss: { kind: "label", fa: "علاقه‌ای ندارم" },

  // ── rows ─────────────────────────────────────────────────────
  row_see_more: { kind: "label", fa: "مشاهده بیشتر" },
  row_see_more_sub: { kind: "label", fa: "همه تجربه‌های این دسته" },
  row_all_link: { kind: "label", fa: "مشاهده همه تجربه‌های {world}" },
  new_tab_hint: { kind: "sentence", fa: "در تب جدید باز می‌شود" },

  // ── states ───────────────────────────────────────────────────
  empty_filters: {
    kind: "sentence",
    fa: "با این فیلترها تجربه‌ای پیدا نشد؛ یکی از فیلترها را بردار یا همه را پاک کن",
  },
  search_empty: {
    kind: "sentence",
    fa: "چیزی پیدا نشد؛ املای عبارت را بررسی کن یا فیلترها را پاک کن",
  },
  search_did_you_mean: {
    kind: "sentence",
    fa: "شاید منظورت این بود؟",
  },
  dev_note: {
    kind: "sentence",
    fa: "داده‌ی نمونه‌ی توسعه؛ تجربه‌های واقعی هنوز منتشر نشده‌اند",
  },
  error: { kind: "sentence", fa: "بارگذاری تجربه‌ها انجام نشد؛ دوباره تلاش کن" },
  retry: { kind: "label", fa: "تلاش دوباره" },
  login_cta: { kind: "sentence", fa: "برای رزرو، وارد شو" },
  login_button: { kind: "label", fa: "ورود" },

  // ── splash ───────────────────────────────────────────────────
  splash_tagline: { kind: "sentence", fa: "هر تجربه، یک پلن تازه" },
  splash_loading: { kind: "label", fa: "در حال آماده‌سازی" },
  splash_skip: { kind: "label", fa: "رد کردن" },
} satisfies Record<string, { kind: CopyKind; fa: string }>;

export type CopyKey = keyof typeof copy;
export const DISCOVER_COPY = copy;

/**
 * Resolve a copy key, interpolating `{placeholder}` vars. Number values are
 * rendered with Persian digits via `Intl.NumberFormat("fa-IR")` (brief §1.6).
 */
export function t(key: CopyKey, vars?: Record<string, string | number>): string {
  let out = DISCOVER_COPY[key].fa;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      const rendered = typeof v === "number" ? new Intl.NumberFormat("fa-IR").format(v) : v;
      out = out.replaceAll(`{${k}}`, rendered);
    }
  }
  return out;
}
