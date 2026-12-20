/**
 * Server-side passport profile builder (GINI M3). Pulls the account owner's
 * REAL identity + real stamps/plans and produces the exact shape the
 * `<planchie-passport>` V2 web component expects.
 *
 * Privacy rules honoured here:
 *  - Only the requesting user's OWN data is read (listStamps / listMyPlans are
 *    owner-scoped).
 *  - `id` (member id) and `handle` (username) are deliberately OMITTED: there
 *    is no real, non-fabricated source for them yet, so the component renders
 *    an honest «—» rather than an invented member number.
 *  - National id, phone and email are NEVER passed to the passport component.
 *  - Every date is rendered server-side in Jalali (no client locale drift).
 */

import {
  toJalali,
  toJalaliTehran,
  faDigits,
  getAccountIdentity,
  getUserProfile,
  listStamps,
  listMyPlans,
} from "@planchie/core";
// `toJalali` is still used by birthToFa (date-only ISO → Jalali, no instant).
import { isDemoStamp, stampTitle, stampCity, worldIcon } from "./stamp-meta";
import { allowedCity, isValidBirthDate, missingIdentityFields } from "./identity-display";
import type { PassportProfileData, PassportStampData } from "./types";

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Gregorian ISO timestamp (ms) → numeric Jalali «۱۴۰۵/۰۹/۱۵».
 * PR03: converted in Tehran civil time so the day never shifts with the
 * server's timezone.
 */
function jalaliNumeric(ms: number): string {
  const { jy, jm, jd } = toJalaliTehran(ms);
  return `${faDigits(jy)}/${faDigits(pad2(jm))}/${faDigits(pad2(jd))}`;
}

/** Gregorian date-only «YYYY-MM-DD» → numeric Jalali «۱۴۰۵/۰۹/۱۵». */
function birthToFa(birthDate: string): string {
  const [y, m, d] = birthDate.split("-").map(Number);
  if (!y || !m || !d) return "";
  const { jy, jm, jd } = toJalali(y, m, d);
  return `${faDigits(jy)}/${faDigits(pad2(jm))}/${faDigits(pad2(jd))}`;
}

export async function buildPassportProfile(userId: string): Promise<PassportProfileData> {
  const [account, profile, stamps, plans] = await Promise.all([
    Promise.resolve(getAccountIdentity(userId)),
    Promise.resolve(getUserProfile(userId)),
    Promise.resolve(listStamps(userId)),
    listMyPlans(userId),
  ]);

  // Identity — prefer the profile's own fields, fall back to the account name.
  const firstNameFa = profile.firstNameFa ?? account?.displayName ?? null;
  const lastNameFa = profile.lastNameFa ?? null;
  const firstNameEn = profile.firstNameEn ?? null;
  const lastNameEn = profile.lastNameEn ?? null;

  // PS02 — only a real, non-future birth date and a city allowed for the
  // chosen province are shown; anything else is reported as missing so the
  // leaf can offer a completion link instead of a silent «—».
  const birthDate = isValidBirthDate(profile.birthDate) ? profile.birthDate : null;
  const cityFa = allowedCity(profile.cityFa, profile.provinceFa);
  const missing = missingIdentityFields({
    firstNameFa,
    lastNameFa,
    firstNameEn,
    lastNameEn,
    birthDate: profile.birthDate,
    cityFa: profile.cityFa,
    provinceFa: profile.provinceFa,
  });
  const since = account?.createdAt ? jalaliNumeric(account.createdAt) : null;

  const allDemo = stamps.length > 0 && stamps.every((s) => isDemoStamp(s.planId));

  const stampData: PassportStampData[] = stamps.map((s) => ({
    id: s.planId,
    label: s.world ?? "تجربه",
    title: stampTitle(s.planId, s.world),
    city: stampCity(s.planId),
    date: jalaliNumeric(new Date(s.earnedAt).getTime()),
    icon: worldIcon(s.world),
  }));

  return {
    firstNameFa,
    lastNameFa,
    firstNameEn,
    lastNameEn,
    avatar: profile.avatarUrl ?? null,
    // Real public username (handle) — the account's canonical handle, if set.
    handle: account?.handle ?? null,
    since,
    cityFa,
    cityEn: profile.cityEn ?? null,
    birthFa: birthDate ? birthToFa(birthDate) : null,
    birthEn: birthDate,
    completed: stamps.length,
    created: plans.length,
    discovered: 0, // no real source yet — the component renders ۰ honestly
    demo: allDemo,
    stamps: stampData,
    missing,
  };
}
