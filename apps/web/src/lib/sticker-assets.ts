/**
 * Server-side sticker asset resolution (redesign epic Phase 4).
 *
 * Pages should reference stickers by their SEMANTIC id from the registry, not
 * by a hardcoded file path — so a re-sync of the 1090-sticker set (NO 5 + NO 6
 * + Tehran) never leaves a dangling path behind. This module reads the generated
 * `index.json` once at module load and exposes `stickerPath(id)` /
 * `stickerAlt(id)`.
 *
 * The ids used here are the curated ones from `@planchie/core/artwork` meta
 * (WORLD_STICKERS, SURFACE_DEFAULTS, TOPIC_STICKERS) plus a few explicit
 * contextual picks — never random decoration.
 */
import index from "../../public/brand/stickers/v1/index.json";

interface StickerRecord {
  id: number;
  fa: string;
  en: string;
  path: string | null;
  icon: string | null;
}

const BASE = "/brand/stickers/v1/";

const byId = new Map<number, StickerRecord>();
for (const item of (index as { items: StickerRecord[] }).items) {
  byId.set(item.id, item);
}

/** Public URL for a sticker id, or null when the id is not in the index. */
export function stickerPath(id: number): string | null {
  const rec = byId.get(id);
  if (!rec?.path) return null;
  return `${BASE}${rec.path}`;
}

/** Persian alt/label for a sticker id (empty string when unknown). */
export function stickerAlt(id: number): string {
  return byId.get(id)?.fa ?? "";
}

/** Icon variant URL (96px) for small glyphs, falling back to the WebP. */
export function stickerIconPath(id: number): string | null {
  const rec = byId.get(id);
  const rel = rec?.icon ?? rec?.path;
  return rel ? `${BASE}${rel}` : null;
}

/**
 * A `StickerIndex` (the shape `resolveArt` expects) backed by the generated
 * index, for server components that must resolve artwork during SSR.
 */
export function stickerIndexForServer(): {
  get(id: number): { fa: string; en: string; path: string | null; icon: string | null } | null;
} {
  return {
    get(id) {
      const rec = byId.get(id);
      if (!rec) return null;
      // `resolveArt` prepends `/brand/stickers/v1/` itself, so the index must
      // hand back the RELATIVE path (e.g. "webp/449-….webp"), not a full URL.
      return { fa: rec.fa, en: rec.en, path: rec.path, icon: rec.icon };
    },
  };
}

/**
 * Contextual sticker ids for the home «همین دور و بر» section. These are
 * semantic picks (time buckets + city + map), resolved through the registry so
 * the paths can never drift from the actual asset set.
 */
export const NEARBY_STICKERS = {
  city: 19, // تهران — tehran-skyline
  map: 7, // نقشه — folded-map
  now: 8, // ساعت — alarm-clock
  tonight: 71, // ماه‌گرد — crescent-moon-heart
  week: 73, // هفته مهم — week-strip-planner
  soon: 74, // بازه زمانی — calendar-pages-with-arrow
  weekend: 227, // گردش آخر هفته — picnic-basket
  near: 12, // لوکیشن — location-pin
} as const;

/**
 * Contextual sticker ids for empty states — one calm, on-topic illustration per
 * surface so an empty page still feels like PlanChie rather than a blank box.
 * Resolved through the registry (never a hardcoded path).
 */
export const EMPTY_STATE_STICKERS = {
  plans: 352, // ایده — idea spark
  invites: 421, // کارت دعوت — invitation card
  tickets: 81, // بلیت — ticket
  albums: 345, // دوربین عکس فوری — instant camera
  discover: 691, // کشف اطراف — discover nearby
  groups: 430, // گروه — three friends
  memories: 447, // ثبت خاطره — diary pencil
} as const;
