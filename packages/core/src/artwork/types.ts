/**
 * Sticker artwork — the shared contract for entity imagery (plan cover, group
 * emblem, invite card, memory/passport mark). Binary lives in the public asset
 * store (`/brand/stickers/v1/…`); records store only a reference.
 *
 * Non-negotiable #6/#10: AI never invents facts. The "auto" choice below is a
 * deterministic, rule-based fallback (topic → world → neutral), never random,
 * and never a hard constraint on the plan itself.
 */

/** Fixed asset-set version — matches the generated index.json `version`. */
export const STICKER_VERSION = "v1";

/**
 * The choice persisted on an entity. Only one of these is stored; the binary
 * is resolved to a public path at render time (see `resolveArt`).
 */
export type ArtChoice =
  /** Let the system pick a sticker deterministically from topic/world. */
  | { kind: "auto" }
  /** An explicit sticker picked by the user (or a suggested one they accepted). */
  | { kind: "sticker"; id: number; version: string }
  /** A user upload — the binary is stored in the media layer; only the key here. */
  | { kind: "upload"; key: string }
  /** Explicitly no artwork (render the neutral/empty fallback). */
  | { kind: "none" };

/** Where this artwork appears. Drives defaults, allowed sets, and privacy. */
export type ArtSurface = "plan" | "group" | "invite" | "memory" | "passport";

/** Sensitive-content buckets excluded from auto-suggest and public surfaces. */
export type SensitiveCategory =
  | "adult"
  | "tobacco"
  | "alcohol"
  | "identity"
  | "medical"
  | "personal-joke"
  | "profanity";

export interface StickerRef {
  /** Numeric id from the 448-sticker set (index.json). */
  id: number;
  version: string;
  /** Public URL relative to `/brand/stickers/v1/` (e.g. `webp/039-….webp`). */
  path: string | null;
  icon: string | null;
  /** Persian display label (alt text / search term). */
  fa: string;
  /** English label (search term). */
  en: string;
  /** Sensitive buckets this sticker belongs to (empty = safe). */
  sensitive: SensitiveCategory[];
}

/** The fully-resolved artwork for a surface — what the UI renders. */
export interface ResolvedArt {
  surface: ArtSurface;
  /** Public URL (`/brand/stickers/v1/…`) or null when there is nothing to show. */
  src: string | null;
  kind: "sticker" | "upload" | "none";
  stickerId: number | null;
  /** Persian alt text (never empty for a rendered sticker). */
  alt: string;
  sensitive: boolean;
  /** Human-readable Persian explanation of how this was chosen (explainable). */
  reason: string;
}

/** Context the resolver uses to pick a deterministic auto sticker. */
export interface ArtContext {
  surface: ArtSurface;
  /** One of the seven Worlds (D9), e.g. «طبیعت». */
  world?: string | null;
  /** Free-text topic hint (e.g. «کتابخوانی»), matched against topic keywords. */
  topic?: string | null;
  /** The explicit persisted choice, if any. */
  choice?: ArtChoice;
  /** Media-layer flag: does this entity already have a valid uploaded image? */
  hasValidMedia?: boolean;
  /**
   * Canonical URL for the uploaded media (e.g. `/api/plans/<id>/media/<key>`).
   * When present it wins over the legacy `/media/<key>` path so the live-gated
   * route is the single source of truth for uploaded covers.
   */
  mediaUrl?: string | null;
}
