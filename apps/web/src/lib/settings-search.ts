import { normalizePersianText } from "./persian-text";

/**
 * Settings search (ST01) — find a settings section by a Persian phrase.
 *
 * Pure and dependency-free so the matching rules are unit-tested. Matching is
 * done on normalized Persian text (Arabic ي/ك, half-space, digits) and is a
 * substring match over the section label plus its synonyms, so «نشست»,
 * «ورود» and «اعلان» each land on the right section.
 */

export type SettingsSectionId =
  | "account"
  | "appearance"
  | "interests"
  | "notifications"
  | "visibility"
  | "security"
  | "data"
  | "soon";

export interface SettingsSearchEntry {
  id: SettingsSectionId;
  label: string;
  /** Extra Persian words that should find this section. */
  keywords: string[];
}

export const SETTINGS_SEARCH_INDEX: SettingsSearchEntry[] = [
  {
    id: "account",
    label: "حساب و مشخصات",
    keywords: ["حساب", "مشخصات", "نام", "نام خانوادگی", "شهر", "ایمیل", "پروفایل"],
  },
  {
    id: "appearance",
    label: "ظاهر و تم",
    keywords: ["ظاهر", "تم", "روشن", "تاریک", "حالت نمایش", "شب", "روز", "حرکت", "انیمیشن", "کاهش حرکت"],
  },
  {
    id: "interests",
    label: "علاقه‌مندی‌ها",
    keywords: [
      "علاقه",
      "علاقه‌مندی",
      "جهان",
      "پیشنهاد",
      "سلیقه",
      "تاریخچه",
      "تاریخچه جست‌وجو",
      "شخصی‌سازی",
      "پاک کردن تاریخچه",
    ],
  },
  {
    id: "notifications",
    label: "اعلان‌ها",
    keywords: [
      "اعلان",
      "اعلان‌ها",
      "خبر",
      "پیام",
      "کانال",
      "پوش",
      "ایمیل",
      "پیامک",
      "ساعات سکوت",
      "سکوت",
      "بازاریابی",
      "دعوت",
      "یادآوری",
    ],
  },
  {
    id: "visibility",
    label: "حریم خصوصی",
    keywords: [
      "حریم خصوصی",
      "نمایش",
      "عمومی",
      "خصوصی",
      "پروفایل",
      "فعالیت",
      "فعالیت‌ها",
      "نام نمایشی",
      "نام کاربری",
      "شهر",
      "تاریخ تولد",
      "مسدود",
      "مسدود کردن",
      "مسدودها",
      "مجوز مکان",
      "مکان",
      "موقعیت",
      "GPS",
    ],
  },
  {
    id: "security",
    label: "امنیت و نشست",
    keywords: [
      "امنیت",
      "نشست",
      "ورود",
      "خروج",
      "رمز",
      "دستگاه",
      "حساب کاربری",
      "تغییر شماره",
      "تغییر ایمیل",
      "راه ورود",
      "شماره جدید",
      "ایمیل جدید",
    ],
  },
  {
    id: "data",
    label: "مدیریت داده",
    keywords: ["داده", "حذف حساب", "حذف", "خروجی", "پشتیبان"],
  },
  {
    id: "soon",
    label: "به‌زودی",
    keywords: ["به‌زودی", "آینده", "خروجی گرفتن", "نشست‌های فعال"],
  },
];

/**
 * Return the sections matching `query`, best match first.
 *
 * An empty/whitespace query returns every section in index order. A query that
 * matches nothing returns an empty array (the UI shows an honest "no result"
 * message rather than silently opening a section).
 */
export function searchSettings(query: string): SettingsSearchEntry[] {
  const q = normalizePersianText(query);
  if (!q) return [...SETTINGS_SEARCH_INDEX];
  // Half-space vs space: «اعلان‌ها» normalizes to «اعلان ها» while a user may
  // type «اعلانها». Compare a space-free form as a fallback.
  const qCompact = q.replace(/\s+/g, "");

  const scored: Array<{ entry: SettingsSearchEntry; score: number }> = [];
  for (const entry of SETTINGS_SEARCH_INDEX) {
    const label = normalizePersianText(entry.label);
    const labelCompact = label.replace(/\s+/g, "");
    let score = 0;
    if (label === q) score = 100;
    else if (label.startsWith(q)) score = 80;
    else if (label.includes(q)) score = 60;
    else if (labelCompact.includes(qCompact)) score = 55;
    else if (entry.keywords.some((k) => normalizePersianText(k) === q)) score = 50;
    else if (entry.keywords.some((k) => normalizePersianText(k).includes(q))) score = 30;
    else if (
      entry.keywords.some((k) =>
        normalizePersianText(k).replace(/\s+/g, "").includes(qCompact),
      )
    )
      score = 25;
    if (score > 0) scored.push({ entry, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.entry);
}
