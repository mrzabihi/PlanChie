/**
 * Active image source — the single pointer (`user_profile.avatar_url`) that
 * decides which image the profile/passport shows. It is deliberately
 * independent from the uploaded photo: choosing a default avatar or an initials
 * avatar does NOT delete the uploaded photo, and uploading a photo does NOT
 * force it to become active. The owner picks which source is active.
 *
 * Recognised `avatarUrl` values:
 *  - `/brand/avatars/<id>.webp`  → a default illustrated avatar (avatarId = id)
 *  - `initials:<hex>`            → a generated initials avatar with a colour
 *  - `/api/profile/photo`        → the owner's uploaded photo
 *  - null                        → no image (render initials fallback)
 */

export const PHOTO_AVATAR_URL = "/api/profile/photo";

export type ActiveImageSource =
  | { kind: "photo"; url: string }
  | { kind: "default"; url: string; avatarId: string }
  | { kind: "initials"; url: string; color: string }
  | { kind: "none" };

const DEFAULT_AVATAR_RE = /^\/brand\/avatars\/([a-z0-9-]+)\.webp$/;
const INITIALS_RE = /^initials:([0-9a-fA-F]{3,8})$/;

/** Classify a stored `avatarUrl` into a typed active image source. */
export function resolveActiveImageSource(avatarUrl: string | null | undefined): ActiveImageSource {
  if (!avatarUrl) return { kind: "none" };
  if (avatarUrl === PHOTO_AVATAR_URL) return { kind: "photo", url: avatarUrl };
  const def = DEFAULT_AVATAR_RE.exec(avatarUrl);
  if (def) return { kind: "default", url: avatarUrl, avatarId: def[1]! };
  const ini = INITIALS_RE.exec(avatarUrl);
  if (ini) return { kind: "initials", url: avatarUrl, color: ini[1]! };
  // Unknown internal path — treat as a plain image URL (still internal-only).
  if (avatarUrl.startsWith("/")) return { kind: "default", url: avatarUrl, avatarId: "" };
  return { kind: "none" };
}

/** Build the `avatarUrl` value for a chosen default avatar id. */
export function defaultAvatarUrl(avatarId: string): string {
  return `/brand/avatars/${avatarId}.webp`;
}

/** Build the `avatarUrl` value for an initials avatar colour (hex, no `#`). */
export function initialsAvatarUrl(hex: string): string {
  return `initials:${hex.replace("#", "")}`;
}
