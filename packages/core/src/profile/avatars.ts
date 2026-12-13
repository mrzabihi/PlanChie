/**
 * Client-safe avatar constants. Kept in a standalone module (no imports) so a
 * client component can import it via the `@planchie/core/profile/avatars`
 * subpath without pulling the main barrel — which imports `node:crypto` and
 * cannot be bundled for the browser.
 */

/** Default avatar set shipped under `/brand/avatars/` (12 illustrated faces). */
export const DEFAULT_AVATARS = [
  "01-thoughtful-man",
  "02-joyful-woman",
  "03-confident-woman-p-beanie",
  "04-low-energy-man",
  "05-cheerful-older-woman",
  "06-kind-older-man",
  "07-curious-man-glasses",
  "08-thoughtful-woman",
  "09-playful-man",
  "10-determined-woman-p-beanie",
  "11-peaceful-low-energy-woman",
  "12-excited-man",
] as const;

export type DefaultAvatar = (typeof DEFAULT_AVATARS)[number];

/** Build the internal path for a default avatar id. */
export function defaultAvatarPath(id: string): string {
  return `/brand/avatars/${id}.webp`;
}
