/**
 * PR05 — one avatar resolver shared by the header menu, the profile card and
 * the passport, so every surface renders the SAME chosen image after a reload
 * or a second sign-in.
 *
 * Stored shapes (see `UserProfile.avatarUrl`):
 *   - `/brand/avatars/…`   → a default illustrated avatar (internal path)
 *   - `initials:<hex>`     → a generated initials avatar with a chosen colour
 *   - `/api/profile/photo` → the owner's uploaded photo (owner-scoped route)
 *   - null                 → fall back to the first letter on the gold token
 *
 * External URLs are never rendered (privacy: no image beacons).
 */

export type AvatarDisplay =
  | { kind: "image"; src: string }
  | { kind: "initials"; color: string; letter: string }
  | { kind: "letter"; letter: string };

const INITIALS_RE = /^initials:([0-9a-fA-F]{6})$/;

export function resolveAvatar(avatarUrl: string | null | undefined, name: string): AvatarDisplay {
  const letter = name.trim().slice(0, 1) || "پ";
  if (!avatarUrl) return { kind: "letter", letter };

  const initials = INITIALS_RE.exec(avatarUrl);
  if (initials) return { kind: "initials", color: `#${initials[1]}`, letter };

  // Only same-origin rooted paths are rendered — never `//host` or a scheme.
  if (avatarUrl.startsWith("/") && !avatarUrl.startsWith("//")) {
    return { kind: "image", src: avatarUrl };
  }
  return { kind: "letter", letter };
}
