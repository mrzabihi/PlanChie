/**
 * Memory media (PR10) — private-first photo storage for memories.
 *
 * A memory photo is validated and EXIF-stripped with the same dependency-free
 * validator used for profile photos, then a derived thumbnail is generated.
 * Both the original and the thumbnail are stored as bytes and served ONLY
 * through the live-gated media route — never from a static path.
 *
 * Invariants:
 *  1. Uploading a photo never makes it public; it is appended to the private
 *     `media` list only.
 *  2. A public viewer can read a photo ONLY while the memory is `published`
 *     AND that exact photo is in the consented `publicMedia` snapshot.
 *  3. The owner can always read their own photos (private copy + album),
 *     regardless of status.
 *  4. Revoking consent flips the memory to `revoked`, so the public gate closes
 *     the original, the thumbnail, and any previously shared link at once.
 *  5. Only the owner may upload or delete a photo (foreign id → 404).
 */
import { Errors } from "@planchie/shared";
import { validateAndCleanPhotoStrict, photoMime, type PhotoFormat } from "../profile/image";
import {
  devId,
  devMagazineStore,
  isDevMagazineMode,
  type DevMemory,
  type DevMemoryMedia,
} from "./dev-store";
import type { MagazineActor } from "./editorial.usecase";

export const MEMORY_MEDIA_MAX = 12;
export const MEMORY_THUMB_WIDTH = 480;

/** Canonical URL for a memory photo (served by the live-gated route). */
export function memoryMediaUrl(memoryId: string, mediaId: string): string {
  return `/api/magazine/memories/${memoryId}/media/${mediaId}`;
}

/** Extract the media id from a canonical memory media URL, or null. */
export function parseMemoryMediaId(url: string): string | null {
  const m = /^\/api\/magazine\/memories\/[^/]+\/media\/([^/?#]+)$/.exec(url);
  return m?.[1] ?? null;
}

function isOwner(memory: DevMemory, actor: MagazineActor): boolean {
  return memory.authorId === actor.userId;
}

async function buildThumbnail(
  cleaned: Buffer,
  format: PhotoFormat,
): Promise<{ data: Buffer; mime: string }> {
  try {
    const mod = await import("sharp");
    const sharp = mod.default;
    const data = await sharp(cleaned)
      .resize({ width: MEMORY_THUMB_WIDTH, withoutEnlargement: true })
      .webp({ quality: 72 })
      .toBuffer();
    return { data, mime: "image/webp" };
  } catch {
    // No image pipeline available — keep the cleaned original as the thumb so
    // the feature still works; the route contract is unchanged.
    return { data: cleaned, mime: photoMime(format) };
  }
}

export interface UploadMemoryMediaInput {
  memoryId: string;
  bytes: Buffer;
}

export interface UploadedMemoryMedia {
  id: string;
  url: string;
  thumbUrl: string;
  kind: "photo";
}

/**
 * Owner uploads a photo to one of their memories. Validates + EXIF-strips,
 * derives a thumbnail, stores both, and appends the photo to the private
 * `media` list. Never touches `publicMedia` or status.
 */
export async function uploadMemoryMedia(
  rawInput: UploadMemoryMediaInput,
  actor: MagazineActor,
): Promise<UploadedMemoryMedia> {
  if (!actor.userId) throw Errors.forbidden();
  const memoryId = typeof rawInput?.memoryId === "string" ? rawInput.memoryId.trim() : "";
  if (!memoryId) throw Errors.invalid("شناسهٔ خاطره لازم است");

  const validation = await validateAndCleanPhotoStrict(rawInput.bytes);
  if (!validation.ok || !validation.cleaned || !validation.format) {
    throw Errors.invalid(validation.message ?? "فایل تصویر معتبر نیست");
  }

  if (!isDevMagazineMode()) throw Errors.internal();

  const memory = devMagazineStore.memories.get(memoryId);
  if (!memory || !isOwner(memory, actor)) throw Errors.notFound("خاطره پیدا نشد");

  if (memory.media.length >= MEMORY_MEDIA_MAX) {
    throw Errors.invalid("حداکثر ۱۲ رسانه برای هر خاطره");
  }

  const thumb = await buildThumbnail(validation.cleaned, validation.format);
  const mediaId = devId("mm");
  const url = memoryMediaUrl(memoryId, mediaId);

  devMagazineStore.memoryMediaBlobs.set(mediaId, {
    memoryId,
    data: validation.cleaned,
    mime: photoMime(validation.format),
    thumbData: thumb.data,
    thumbMime: thumb.mime,
    createdAt: Date.now(),
  });

  const entry: DevMemoryMedia = { kind: "photo", url };
  memory.media = [...memory.media, entry];
  memory.updatedAt = Date.now();

  return { id: mediaId, url, thumbUrl: `${url}?variant=thumb`, kind: "photo" };
}

/**
 * Owner removes a photo from their memory. Also drops it from the consented
 * public snapshot so a removed photo can never stay public.
 */
export async function deleteMemoryMedia(
  rawInput: { memoryId: string; mediaId: string },
  actor: MagazineActor,
): Promise<{ id: string; removed: true }> {
  if (!actor.userId) throw Errors.forbidden();
  const memoryId = typeof rawInput?.memoryId === "string" ? rawInput.memoryId.trim() : "";
  const mediaId = typeof rawInput?.mediaId === "string" ? rawInput.mediaId.trim() : "";
  if (!memoryId || !mediaId) throw Errors.invalid("شناسهٔ رسانه لازم است");

  if (!isDevMagazineMode()) throw Errors.internal();

  const memory = devMagazineStore.memories.get(memoryId);
  if (!memory || !isOwner(memory, actor)) throw Errors.notFound("خاطره پیدا نشد");

  const blob = devMagazineStore.memoryMediaBlobs.get(mediaId);
  if (!blob || blob.memoryId !== memoryId) throw Errors.notFound("رسانه");

  const url = memoryMediaUrl(memoryId, mediaId);
  memory.media = memory.media.filter((m) => m.url !== url);
  memory.publicMedia = memory.publicMedia.filter((m) => m.url !== url);
  memory.updatedAt = Date.now();
  devMagazineStore.memoryMediaBlobs.delete(mediaId);

  return { id: mediaId, removed: true };
}

export interface MemoryMediaBytes {
  data: Buffer;
  mime: string;
}

/**
 * The single live gate for reading memory photo bytes.
 *
 *  - Public: memory is `published` AND this exact photo is in `publicMedia`.
 *  - Owner: always (private copy + album), regardless of status.
 *  - Everyone else: null (the route answers 404 — no existence leak).
 *
 * Because the check runs on EVERY request against the current memory row, a
 * revoke closes the original, the thumbnail, and any old link immediately.
 */
export async function getMemoryMediaForViewer(
  memoryId: string,
  mediaId: string,
  viewerUserId: string | null,
  variant: "original" | "thumb" = "original",
): Promise<MemoryMediaBytes | null> {
  if (!isDevMagazineMode()) return null;
  const memory = devMagazineStore.memories.get(memoryId);
  if (!memory) return null;
  const blob = devMagazineStore.memoryMediaBlobs.get(mediaId);
  if (!blob || blob.memoryId !== memoryId) return null;

  const url = memoryMediaUrl(memoryId, mediaId);
  const isPublic =
    memory.status === "published" && memory.publicMedia.some((pm) => pm.url === url);
  const isOwner = viewerUserId !== null && memory.authorId === viewerUserId;
  if (!isPublic && !isOwner) return null;

  return variant === "thumb"
    ? { data: blob.thumbData, mime: blob.thumbMime }
    : { data: blob.data, mime: blob.mime };
}

/**
 * Owner album read — every photo attached to the owner's memories, regardless
 * of publication status. Album independence from the «مهر» (consent seal) is
 * structural: this never consults `status` or `publicMedia`.
 */
export async function listMyMemoryMedia(
  userId: string,
): Promise<Array<{ memoryId: string; url: string; thumbUrl: string; kind: "photo" | "video" }>> {
  if (!userId) throw Errors.forbidden();
  if (!isDevMagazineMode()) return [];
  const out: Array<{
    memoryId: string;
    url: string;
    thumbUrl: string;
    kind: "photo" | "video";
  }> = [];
  for (const memory of devMagazineStore.memories.values()) {
    if (memory.authorId !== userId) continue;
    for (const media of memory.media) {
      out.push({
        memoryId: memory.id,
        url: media.url,
        thumbUrl: media.kind === "photo" ? `${media.url}?variant=thumb` : media.url,
        kind: media.kind,
      });
    }
  }
  return out;
}
