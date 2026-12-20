/**
 * PS02 — «هویت دوزبانه‌ام را ببینم».
 *
 * Pure helpers that decide what the passport identity leaf may show:
 *  - a birth date is shown only when it is a real, non-future ISO date;
 *  - a city is shown only when it belongs to the chosen province (or when no
 *    province is set, the trimmed city is kept as-is);
 *  - missing identity fields are reported so the leaf can offer a completion
 *    link instead of a silent «—».
 *
 * National id, phone, email and bank data are never part of this contract.
 */

import {
  canonicalCityInProvince,
  findProvince,
  isCityInProvince,
} from "@planchie/core/geo/regions";

const BIRTH_RE = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar date in `YYYY-MM-DD` form that is not in the future. */
export function isValidBirthDate(value: string | null | undefined, now = Date.now()): boolean {
  if (!value || !BIRTH_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  if (d.toISOString().slice(0, 10) !== value) return false;
  return d.getTime() <= now;
}

/**
 * The city to display, or null when it is not an allowed city for the
 * province. With no province set, a trimmed city is accepted as-is.
 */
export function allowedCity(
  cityFa: string | null | undefined,
  provinceFa: string | null | undefined,
): string | null {
  const city = cityFa?.trim();
  if (!city) return null;
  const province = provinceFa?.trim();
  if (!province) return city;
  if (!findProvince(province)) return null;
  if (!isCityInProvince(city, province)) return null;
  return canonicalCityInProvince(city, province) ?? city;
}

export type IdentityField =
  | "firstNameFa"
  | "lastNameFa"
  | "firstNameEn"
  | "lastNameEn"
  | "birthDate"
  | "cityFa";

export interface IdentitySource {
  firstNameFa?: string | null;
  lastNameFa?: string | null;
  firstNameEn?: string | null;
  lastNameEn?: string | null;
  birthDate?: string | null;
  cityFa?: string | null;
  provinceFa?: string | null;
}

/** Identity fields that are missing or invalid and can be completed. */
export function missingIdentityFields(
  source: IdentitySource,
  now = Date.now(),
): IdentityField[] {
  const missing: IdentityField[] = [];
  if (!source.firstNameFa?.trim()) missing.push("firstNameFa");
  if (!source.lastNameFa?.trim()) missing.push("lastNameFa");
  if (!source.firstNameEn?.trim()) missing.push("firstNameEn");
  if (!source.lastNameEn?.trim()) missing.push("lastNameEn");
  if (!isValidBirthDate(source.birthDate, now)) missing.push("birthDate");
  if (!allowedCity(source.cityFa, source.provinceFa)) missing.push("cityFa");
  return missing;
}

/** Deep link that opens the identity edit sheet on «زندگی من». */
export function identityCompletionHref(field: IdentityField): string {
  return `/profile?field=${field}`;
}
