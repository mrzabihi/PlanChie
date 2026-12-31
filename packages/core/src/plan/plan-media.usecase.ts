/**
 * Plan media — cover, thumbnail, and gallery photos for a plan.
 *
 * Mirrors the memory-media pattern: validate + EXIF-strip with the shared
 * dependency-free validator, derive a thumbnail with sharp when available,
 * store bytes in the media layer (never a public static path), and serve them
 * only through the live-gated route.
 *
 * Invariants:
 *  1. Only the host may upload or delete media for their own plan (foreign id → 404).
 *  2. A plan's cover is `artChoice` (kind "upload" → key). The gallery is a
 *     separate ordered list of media ids; the thumbnail is an optional explicit
 *     media id (falls back to the cover's focal point when absent).
 *  3. Uploading never publishes anything; it only appends to the draft's media.
 *  4. Deleting a media item removes it from the gallery and clears the cover /
 *     thumbnail reference if it pointed at that item — it never touches another
 *     plan's media or a published snapshot.
 *  5. Media bytes are served only to the host (draft) or to anyone who may view
 *     the plan (published public) — the route re-checks access on every request.
 */
import { Errors } from "@planchie/shared";
import { validateAndCleanPhotoStrict, photoMime, type PhotoFormat } from "../profile/image";
import { devGetPlan, devUpdatePlan, isDevPlanMode, type DevPlan } from "./dev-store";

export const PLAN_MEDIA_MAX = 12;
export const PLAN_THUMB_WIDTH = 480;

export interface PlanMediaBlob {
  planId: string;
  data: Buffer;
  mime: string;
  thumbData: Buffer;
  thumbMime: string;
  createdAt: number;
}

export interface PlanMediaEntry {
  id: string;
  url: string;
  thumbUrl: string;
  kind: "photo";
  isCover?: boolean;
}

interface PlanMediaStore {
  blobs: Map<string, PlanMediaBlob>;
  /** planId → ordered media ids */
  gallery: Map<string, string[]>;
  /** planId → explicit thumbnail media id */
  thumbs: Map<string, string>;
}

const globalForPlanMedia = globalThis as unknown as { __planchiePlanMediaStore?: PlanMediaStore };

function store(): PlanMediaStore {
  if (!globalForPlanMedia.__planchiePlanMediaStore) {
    globalForPlanMedia.__planchiePlanMediaStore = {
      blobs: new Map(),
      gallery: new Map(),
      thumbs: new Map(),
    };
  }
  return globalForPlanMedia.__planchiePlanMediaStore;
}

function mediaId(): string {
  return `pm_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

/** Canonical URL for a plan media item (served by the live-gated route). */
export function planMediaUrl(planId: string, id: string): string {
  return `/api/plans/${planId}/media/${id}`;
}

/** Extract the media id from a canonical plan media URL, or null. */
export function parsePlanMediaId(url: string): string | null {
  const m = /^\/api\/plans\/[^/]+\/media\/([^/?#]+)$/.exec(url);
  return m?.[1] ?? null;
}

async function buildThumbnail(
  cleaned: Buffer,
  format: PhotoFormat,
): Promise<{ data: Buffer; mime: string }> {
  try {
    const mod = await import("sharp");
    const sharp = mod.default;
    const data = await sharp(cleaned)
      .resize({ width: PLAN_THUMB_WIDTH, withoutEnlargement: true })
      .webp({ quality: 72 })
      .toBuffer();
    return { data, mime: "image/webp" };
  } catch {
    return { data: cleaned, mime: photoMime(format) };
  }
}

export interface UploadPlanMediaInput {
  planId: string;
  bytes: Buffer;
}

export interface UploadedPlanMedia extends PlanMediaEntry {
  /** True when this upload became the plan's cover (first upload / no cover yet). */
  isCover: boolean;
}

/**
 * Host uploads a photo to their plan. Validates + EXIF-strips, derives a
 * thumbnail, stores both, appends to the gallery, and — when the plan has no
 * upload cover yet — sets it as the cover (`artChoice` kind "upload").
 */
export async function uploadPlanMedia(
  rawInput: UploadPlanMediaInput,
  ctx: { userId: string },
): Promise<UploadedPlanMedia> {
  if (!ctx.userId) throw Errors.forbidden();
  const planId = typeof rawInput?.planId === "string" ? rawInput.planId.trim() : "";
  if (!planId) throw Errors.invalid("شناسهٔ پلن لازم است");

  const validation = await validateAndCleanPhotoStrict(rawInput.bytes);
  if (!validation.ok || !validation.cleaned || !validation.format) {
    throw Errors.invalid(validation.message ?? "فایل تصویر معتبر نیست");
  }

  if (!isDevPlanMode()) throw Errors.internal();

  const plan = devGetPlan(planId);
  if (!plan) throw Errors.notFound("پلن");
  if (plan.hostId !== ctx.userId) throw Errors.notFound("پلن");

  const s = store();
  const list = s.gallery.get(planId) ?? [];
  if (list.length >= PLAN_MEDIA_MAX) {
    throw Errors.invalid(`حداکثر ${PLAN_MEDIA_MAX} تصویر برای هر پلن`);
  }

  const thumb = await buildThumbnail(validation.cleaned, validation.format);
  const id = mediaId();
  const url = planMediaUrl(planId, id);

  s.blobs.set(id, {
    planId,
    data: validation.cleaned,
    mime: photoMime(validation.format),
    thumbData: thumb.data,
    thumbMime: thumb.mime,
    createdAt: Date.now(),
  });
  s.gallery.set(planId, [...list, id]);

  // First upload becomes the cover unless the host already picked a sticker.
  const hasUploadCover = plan.artChoice?.kind === "upload";
  const isCover = !hasUploadCover;
  if (isCover) {
    devUpdatePlan(planId, { artChoice: { kind: "upload", key: id } });
  }

  return { id, url, thumbUrl: `${url}?variant=thumb`, kind: "photo", isCover };
}

/** Ordered gallery for a plan (host view). */
export function listPlanMedia(planId: string): PlanMediaEntry[] {
  const s = store();
  const ids = s.gallery.get(planId) ?? [];
  const plan = devGetPlan(planId);
  const coverKey = plan?.artChoice?.kind === "upload" ? plan.artChoice.key : null;
  return ids.map((id) => {
    const url = planMediaUrl(planId, id);
    return {
      id,
      url,
      thumbUrl: `${url}?variant=thumb`,
      kind: "photo" as const,
      isCover: coverKey === id,
    };
  });
}

/** Explicit thumbnail media id for a plan, or null (falls back to cover). */
export function getPlanThumbnailId(planId: string): string | null {
  return store().thumbs.get(planId) ?? null;
}

/** Host sets (or clears) the explicit thumbnail media id. */
export function setPlanThumbnail(planId: string, mediaIdValue: string | null, ctx: { userId: string }): void {
  if (!isDevPlanMode()) throw Errors.internal();
  const plan = devGetPlan(planId);
  if (!plan || plan.hostId !== ctx.userId) throw Errors.notFound("پلن");
  const s = store();
  if (mediaIdValue === null) {
    s.thumbs.delete(planId);
    return;
  }
  const list = s.gallery.get(planId) ?? [];
  if (!list.includes(mediaIdValue)) throw Errors.invalid("تصویر انتخاب‌شده در گالری این پلن نیست");
  s.thumbs.set(planId, mediaIdValue);
}

/** Host removes a media item from their plan. */
export function deletePlanMedia(
  rawInput: { planId: string; mediaId: string },
  ctx: { userId: string },
): { id: string; removed: true } {
  if (!isDevPlanMode()) throw Errors.internal();
  const planId = typeof rawInput?.planId === "string" ? rawInput.planId.trim() : "";
  const id = typeof rawInput?.mediaId === "string" ? rawInput.mediaId.trim() : "";
  if (!planId || !id) throw Errors.invalid("شناسهٔ رسانه لازم است");

  const plan = devGetPlan(planId);
  if (!plan || plan.hostId !== ctx.userId) throw Errors.notFound("پلن");

  const s = store();
  const list = s.gallery.get(planId) ?? [];
  if (!list.includes(id)) throw Errors.notFound("تصویر");

  s.gallery.set(
    planId,
    list.filter((x) => x !== id),
  );
  s.blobs.delete(id);
  if (s.thumbs.get(planId) === id) s.thumbs.delete(planId);

  // If the cover pointed at this upload, promote the next remaining photo to
  // cover (or fall back to auto when the gallery is now empty) — never a
  // dangling key.
  if (plan.artChoice?.kind === "upload" && plan.artChoice.key === id) {
    const remaining = s.gallery.get(planId) ?? [];
    devUpdatePlan(planId, {
      artChoice: remaining[0] ? { kind: "upload", key: remaining[0] } : { kind: "auto" },
    });
  }

  return { id, removed: true };
}

/** Read a media blob for serving. Returns null when missing. */
export function getPlanMediaBlob(
  planId: string,
  id: string,
  variant: "original" | "thumb",
): { data: Buffer; mime: string } | null {
  const blob = store().blobs.get(id);
  if (!blob || blob.planId !== planId) return null;
  return variant === "thumb"
    ? { data: blob.thumbData, mime: blob.thumbMime }
    : { data: blob.data, mime: blob.mime };
}

/** Test helper: wipe the in-memory plan media store between cases. */
export function devResetPlanMediaStore(): void {
  const s = store();
  s.blobs.clear();
  s.gallery.clear();
  s.thumbs.clear();
}

/** True when the plan has at least one uploaded media item. */
export function planHasMedia(plan: DevPlan): boolean {
  return (store().gallery.get(plan.id) ?? []).length > 0;
}
