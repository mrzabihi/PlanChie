import type { UserProfile } from "@planchie/core";

/**
 * Profile completeness (PR — «زندگی من» dashboard). Purely derived from the
 * user's own identity fields — no fabricated data. Each field is either filled
 * or not; `percent` drives the honest progress ring on the profile dashboard.
 */

export interface ProfileCompletion {
  /** 0–100, rounded. */
  percent: number;
  filled: number;
  total: number;
  /** Human-readable labels of the fields still missing (for the CTA copy). */
  missingLabels: string[];
}

type FillableField = keyof Pick<
  UserProfile,
  "firstNameFa" | "lastNameFa" | "birthDate" | "cityFa" | "bio" | "avatarUrl"
>;

const FIELDS: [FillableField, string][] = [
  ["firstNameFa", "نام"],
  ["lastNameFa", "نام خانوادگی"],
  ["birthDate", "تاریخ تولد"],
  ["cityFa", "شهر"],
  ["bio", "دربارهٔ من"],
  ["avatarUrl", "تصویر پروفایل"],
];

export function computeProfileCompletion(profile: UserProfile): ProfileCompletion {
  const missingLabels: string[] = [];
  let filled = 0;

  for (const [key, label] of FIELDS) {
    if (profile[key]) filled += 1;
    else missingLabels.push(label);
  }

  const total = FIELDS.length;
  return {
    percent: Math.round((filled / total) * 100),
    filled,
    total,
    missingLabels,
  };
}
