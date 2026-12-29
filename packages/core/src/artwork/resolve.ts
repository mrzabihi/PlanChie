/**
 * Deterministic artwork resolution (§7 technical contract).
 *
 * Order of precedence:
 *   1. explicit user choice (upload / none / valid sticker)
 *   2. auto — valid media → exact topic → world → neutral surface default
 *
 * "auto" is never random and never yields a sensitive sticker (the curated
 * maps in `meta.ts` only reference safe ids). Invalid persisted ids degrade
 * gracefully to the auto path, and the reason always explains the choice.
 */
import { SURFACE_DEFAULTS, TOPIC_STICKERS, WORLD_STICKERS, sensitiveCategories } from "./meta";
import type { ArtContext, ArtSurface, ResolvedArt, StickerRef } from "./types";

/** Read-only view of the sticker index (id → labels + public paths). */
export interface StickerIndex {
  get(id: number): Pick<StickerRef, "fa" | "en" | "path" | "icon"> | null;
}

/** Light Persian normalization for topic/keyword matching (no fuzzy search here). */
export function normalizeForMatch(input: string): string {
  return input
    .toLowerCase()
    .replace(/[يی]/g, "ی")
    .replace(/[كک]/g, "ک")
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/\u200c/g, " ")
    .replace(/[،؛:؛]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(input: string): string[] {
  return normalizeForMatch(input).split(" ").filter(Boolean);
}

function topicStickerId(topic: string): number | null {
  const t = tokens(topic);
  if (t.length === 0) return null;
  // longest keyword first → most specific wins
  const keys = Object.keys(TOPIC_STICKERS).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    const k = tokens(key);
    // every word of the keyword must appear as a whole token in the topic
    if (k.length > 0 && k.every((w) => t.includes(w))) return TOPIC_STICKERS[key] ?? null;
  }
  return null;
}

function build(
  surface: ArtSurface,
  id: number,
  index: StickerIndex,
  reason: string,
): ResolvedArt {
  const rec = index.get(id);
  if (!rec) {
    // corrupt index — degrade to nothing with an honest reason
    return { surface, src: null, kind: "none", stickerId: null, alt: "", sensitive: false, reason };
  }
  const src = rec.path ? `/brand/stickers/v1/${rec.path}` : null;
  const sensitive = sensitiveCategories(id).length > 0;
  return {
    surface,
    src,
    kind: "sticker",
    stickerId: id,
    alt: rec.fa,
    sensitive,
    reason,
  };
}

/**
 * Resolve the artwork to render for a surface.
 * `index` maps an id to its labels/paths (web supplies the loaded index.json).
 */
export function resolveArt(index: StickerIndex, ctx: ArtContext): ResolvedArt {
  const { surface, choice } = ctx;

  // 1 — explicit user choice wins outright.
  if (choice?.kind === "upload") {
    const uploadSrc = ctx.mediaUrl ?? (ctx.hasValidMedia ? `/media/${choice.key}` : null);
    return {
      surface,
      src: uploadSrc,
      kind: "upload",
      stickerId: null,
      alt: "تصویر آپلودشده",
      sensitive: false,
      reason: "تصویری که خودت آپلود کردی",
    };
  }
  if (choice?.kind === "none") {
    return { surface, src: null, kind: "none", stickerId: null, alt: "", sensitive: false, reason: "بدون تصویر" };
  }
  if (choice?.kind === "sticker" && choice.version === "v1") {
    const rec = index.get(choice.id);
    if (rec) {
      return build(surface, choice.id, index, "انتخاب خودت");
    }
    // fall through: invalid persisted id → auto
  }

  // 2 — auto path.
  if (ctx.hasValidMedia) {
    return {
      surface,
      src: ctx.mediaUrl ?? (ctx.choice?.kind === "upload" ? `/media/${ctx.choice.key}` : `/media/cover`),
      kind: "upload",
      stickerId: null,
      alt: "تصویر آپلودشده",
      sensitive: false,
      reason: "تصویری که برای این محتوا هست",
    };
  }
  const topicId = ctx.topic ? topicStickerId(ctx.topic) : null;
  if (topicId !== null) {
    return build(surface, topicId, index, `پیشنهاد خودکار بر اساس موضوع «${ctx.topic}»`);
  }
  const worldId = ctx.world ? WORLD_STICKERS[ctx.world] : undefined;
  if (worldId !== undefined) {
    return build(surface, worldId, index, `پیشنهاد خودکار بر اساس جهان «${ctx.world}»`);
  }
  return build(surface, SURFACE_DEFAULTS[surface], index, "تصویر پیش‌فرض این بخش");
}
