/**
 * Contract for the `<planchie-passport>` web component (V2) — mirrors the
 * `passport.js` profile shape. Types only; importable from client components
 * without dragging the server core barrel.
 */

export interface PassportStampData {
  id: string;
  label: string;
  title: string;
  city: string;
  /** Jalali date-only string, e.g. «۱۴۰۵/۰۹/۱۵». */
  date: string;
  /** V2 seal icon index: 0 کوه · 1 موسیقی · 2 کافه · 3 کتاب · 4 گالری · 5 طبیعت */
  icon: number;
}

export interface PassportProfileData {
  firstNameFa?: string | null;
  lastNameFa?: string | null;
  firstNameEn?: string | null;
  lastNameEn?: string | null;
  /** Internal avatar path only (never an external host). */
  avatar?: string | null;
  /** Non-sensitive membership display id — omitted when there is no real source. */
  id?: string | null;
  handle?: string | null;
  /** Jalali membership date, e.g. «۱۴۰۴/۰۹/۱۵». */
  since?: string | null;
  cityFa?: string | null;
  cityEn?: string | null;
  /** Jalali date-only, only when the owner has provided it. */
  birthFa?: string | null;
  /** Gregorian date-only. */
  birthEn?: string | null;
  discovered?: number | null;
  completed?: number | null;
  created?: number | null;
  stamps?: PassportStampData[];
  /** True when any content is labeled نمونه/توسعه (demo). */
  demo?: boolean;
  /**
   * PS02 — identity fields that are missing or invalid, so the leaf can offer
   * a completion link instead of a silent «—». Never includes national id,
   * phone, email or bank data.
   */
  missing?: string[];
}
