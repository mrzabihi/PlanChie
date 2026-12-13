/**
 * Profile completion contract — the single server-side source of truth for the
 * «تکمیل پروفایل» bar and the «آماده به کار» passport stamp.
 *
 * Six required criteria (PlanChie-Profile-PWA-SIMO-V2 §6):
 *   1. a valid username (handle)
 *   2. Persian first name
 *   3. Persian last name
 *   4. a valid province + city (counted as ONE item)
 *   5. a non-empty bio (after trimming)
 *   6. a deliberate avatar/photo choice (an auto-assigned default does NOT count)
 *
 * `percent` is rounded to the nearest integer (4/6 → 67, 5/6 → 83). `isComplete`
 * is true only when `requiredCount > 0` AND the two counters are exactly equal —
 * a missing configuration is never "complete".
 */

export type CompletionFieldKey =
  | "username"
  | "firstNameFa"
  | "lastNameFa"
  | "location"
  | "bio"
  | "image";

export type CompletionSection =
  | "identity"
  | "about"
  | "location"
  | "image";

export interface MissingField {
  key: CompletionFieldKey;
  /** Persian label shown in the actionable list. */
  label: string;
  /** Which edit section the deep link opens. */
  section: CompletionSection;
  /** Internal allow-listed route (never user-supplied). */
  route: string;
  /** Why it is missing (for copy + analytics code, never PII). */
  reason: "empty" | "invalid" | "not_chosen";
}

export interface ProfileCompletion {
  completedCount: number;
  requiredCount: number;
  /** 0–100, rounded to nearest integer. */
  percent: number;
  isComplete: boolean;
  missingFields: MissingField[];
}

/** The normalized inputs the contract needs. Assembled server-side. */
export interface CompletionInput {
  /** Canonical username, or null when none is set. */
  username: string | null;
  /** Whether the username passes the username contract (admin short-name exception included). */
  usernameValid: boolean;
  firstNameFa: string | null;
  lastNameFa: string | null;
  provinceFa: string | null;
  cityFa: string | null;
  bio: string | null;
  /** True only when the user deliberately chose an avatar or uploaded a photo. */
  hasDeliberateImage: boolean;
}

const LABELS: Record<CompletionFieldKey, string> = {
  username: "نام کاربری",
  firstNameFa: "نام",
  lastNameFa: "نام خانوادگی",
  location: "استان و شهر",
  bio: "دربارهٔ من",
  image: "تصویر پروفایل",
};

const SECTIONS: Record<CompletionFieldKey, CompletionSection> = {
  username: "identity",
  firstNameFa: "identity",
  lastNameFa: "identity",
  location: "location",
  bio: "about",
  image: "image",
};

/** Deep-link route for each missing field (internal allow-list). */
const ROUTES: Record<CompletionFieldKey, string> = {
  username: "/profile?field=username#identity",
  firstNameFa: "/profile?field=firstNameFa#identity",
  lastNameFa: "/profile?field=lastNameFa#identity",
  location: "/profile?field=location#identity",
  bio: "/profile?field=bio#identity",
  image: "/profile?field=image#identity",
};

function nonEmpty(v: string | null): boolean {
  return typeof v === "string" && v.trim().length > 0;
}

export function computeProfileCompletion(input: CompletionInput): ProfileCompletion {
  const missingFields: MissingField[] = [];

  const push = (key: CompletionFieldKey, reason: MissingField["reason"]) => {
    missingFields.push({ key, label: LABELS[key], section: SECTIONS[key], route: ROUTES[key], reason });
  };

  // 1. username
  if (!input.username) push("username", "empty");
  else if (!input.usernameValid) push("username", "invalid");

  // 2. first name
  if (!nonEmpty(input.firstNameFa)) push("firstNameFa", "empty");

  // 3. last name
  if (!nonEmpty(input.lastNameFa)) push("lastNameFa", "empty");

  // 4. province + city (one item)
  if (!nonEmpty(input.provinceFa) || !nonEmpty(input.cityFa)) push("location", "empty");

  // 5. bio
  if (!nonEmpty(input.bio)) push("bio", "empty");

  // 6. deliberate image choice
  if (!input.hasDeliberateImage) push("image", "not_chosen");

  const requiredCount = 6;
  const completedCount = requiredCount - missingFields.length;
  const percent = Math.round((completedCount / requiredCount) * 100);
  const isComplete = requiredCount > 0 && completedCount === requiredCount;

  return { completedCount, requiredCount, percent, isComplete, missingFields };
}
