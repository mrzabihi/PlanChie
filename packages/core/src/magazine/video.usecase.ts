/**
 * Magazine video media-cycle — short (9:16) + long narrative.
 *
 * Spec: PlanChie-Magazine-CLI.md §8 (ویدئوی کوتاه و بلند).
 *
 * Media cycle:  uploading → processing → ready | failed → (retry) → processing
 *
 * Invariants enforced here:
 *  1. A video is NEVER publishable until its media is `ready` — you cannot
 *     publish a broken/absent file (spec §8 «پیش از آماده‌شدن فایل، ویدئوی
 *     خراب منتشر نکن»).
 *  2. `markVideoReady` requires a real media URL — a video cannot be "ready"
 *     without a playable source.
 *  3. Public reads return ONLY `published && mediaStatus === "ready"` videos.
 *  4. Publishing is idempotent — the same video publishes once.
 *  5. Retry from `failed` is bounded and resets to `processing` (خطا و تلاش مجدد).
 */
import { z } from "zod";
import { Errors } from "@planchie/shared";
import {
  devId,
  devMagazineStore,
  isDevMagazineMode,
  type DevVideo,
  type MediaStatus,
} from "./dev-store";
import type { MagazineActor, MagazinePermission } from "./editorial.usecase";

function can(actor: MagazineActor, perm: MagazinePermission): boolean {
  return actor.permissions.includes(perm);
}

/** Bounded retry attempts before a video must be re-uploaded (spec §8). */
const MAX_RETRY_ATTEMPTS = 3;

// ── Input schemas ────────────────────────────────────────────────────────

export const registerVideoInput = z.object({
  title: z.string().trim().min(3, "عنوان ویدئو باید حداقل ۳ حرف باشد").max(160),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "نامک فقط حروف انگلیسی کوچک و خط تیره"),
  kind: z.enum(["short", "long"]),
  orientation: z.enum(["vertical", "landscape"]),
  caption: z.string().trim().max(200).optional(),
  isSponsored: z.boolean().default(false),
  sponsorName: z.string().trim().max(160).optional(),
  planId: z.string().min(1).optional(),
  leagueId: z.string().min(1).optional(),
});

export const videoReadyInput = z.object({
  videoId: z.string().min(1),
  /** Playable transcoded source — required for `ready`. */
  mediaUrl: z.string().url("نشانی ویدئو معتبر نیست"),
  posterUrl: z.string().url("نشانی پوستر معتبر نیست").optional(),
  durationSec: z.number().positive("مدت باید بزرگ‌تر از صفر باشد").max(24 * 3600),
  captionsUrl: z.string().url().optional(),
});

export const videoFailInput = z.object({
  videoId: z.string().min(1),
  reason: z.string().trim().min(1, "علت خطا لازم است").max(500),
});

export const videoActionInput = z.object({
  videoId: z.string().min(1),
});

export type RegisterVideoInput = z.infer<typeof registerVideoInput>;

// ── Use-cases ────────────────────────────────────────────────────────────

/**
 * Author/editor registers a video upload. The media starts `uploading` — it is
 * not publishable until the cycle completes with `ready`.
 */
export async function registerVideo(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ id: string; slug: string; mediaStatus: MediaStatus }> {
  if (!can(actor, "media.upload") && !can(actor, "article.create")) {
    throw Errors.forbidden();
  }
  const parsed = registerVideoInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const input = parsed.data;

  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    for (const v of s.videos.values()) {
      if (v.slug === input.slug) {
        throw Errors.validation({ slug: "این نامک قبلاً استفاده شده است" });
      }
    }
    const id = devId("vid");
    const now = Date.now();
    const video: DevVideo = {
      id,
      slug: input.slug,
      kind: input.kind,
      orientation: input.orientation,
      title: input.title,
      caption: input.caption ?? null,
      creatorId: actor.userId,
      mediaStatus: "uploading",
      mediaUrl: null,
      posterUrl: null,
      durationSec: null,
      captionsUrl: null,
      published: false,
      isSponsored: input.isSponsored,
      sponsorName: input.sponsorName ?? null,
      planId: input.planId ?? null,
      leagueId: input.leagueId ?? null,
      publishedAt: null,
      retryCount: 0,
      failedReason: null,
      createdAt: now,
      updatedAt: now,
    };
    s.videos.set(id, video);
    return { id, slug: input.slug, mediaStatus: "uploading" };
  }
  throw Errors.internal();
}

/** Background worker transition: upload finished, transcoding started. */
export async function markVideoProcessing(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ mediaStatus: MediaStatus }> {
  if (!can(actor, "media.reprocess")) throw Errors.forbidden();
  const { videoId } = videoActionInput.parse(rawInput);
  if (isDevMagazineMode()) {
    const video = devMagazineStore.videos.get(videoId);
    if (!video) throw Errors.notFound("ویدئو پیدا نشد");
    if (video.mediaStatus === "ready") {
      throw Errors.validation({ mediaStatus: "ویدئوی آماده دوباره پردازش نمی‌شود" });
    }
    video.mediaStatus = "processing";
    video.updatedAt = Date.now();
    return { mediaStatus: "processing" };
  }
  throw Errors.internal();
}

/**
 * Background worker transition: transcoding done. Requires a real mediaUrl —
 * a video can never be "ready" without a playable source (invariant #2).
 */
export async function markVideoReady(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ mediaStatus: MediaStatus }> {
  if (!can(actor, "media.reprocess")) throw Errors.forbidden();
  const parsed = videoReadyInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { videoId, mediaUrl, posterUrl, durationSec, captionsUrl } = parsed.data;

  if (isDevMagazineMode()) {
    const video = devMagazineStore.videos.get(videoId);
    if (!video) throw Errors.notFound("ویدئو پیدا نشد");
    video.mediaStatus = "ready";
    video.mediaUrl = mediaUrl;
    video.posterUrl = posterUrl ?? null;
    video.durationSec = durationSec;
    video.captionsUrl = captionsUrl ?? null;
    video.failedReason = null;
    video.updatedAt = Date.now();
    return { mediaStatus: "ready" };
  }
  throw Errors.internal();
}

/** Background worker transition: transcoding failed (retryable). */
export async function markVideoFailed(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ mediaStatus: MediaStatus }> {
  if (!can(actor, "media.reprocess")) throw Errors.forbidden();
  const parsed = videoFailInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { videoId, reason } = parsed.data;

  if (isDevMagazineMode()) {
    const video = devMagazineStore.videos.get(videoId);
    if (!video) throw Errors.notFound("ویدئو پیدا نشد");
    video.mediaStatus = "failed";
    video.failedReason = reason;
    video.updatedAt = Date.now();
    return { mediaStatus: "failed" };
  }
  throw Errors.internal();
}

/** Retry a failed video (bounded). Resets to `processing`. */
export async function retryVideo(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ mediaStatus: MediaStatus }> {
  if (!can(actor, "media.reprocess")) throw Errors.forbidden();
  const { videoId } = videoActionInput.parse(rawInput);
  if (isDevMagazineMode()) {
    const video = devMagazineStore.videos.get(videoId);
    if (!video) throw Errors.notFound("ویدئو پیدا نشد");
    if (video.mediaStatus !== "failed") {
      throw Errors.validation({ mediaStatus: "فقط ویدئوی ناموفق قابل تلاش مجدد است" });
    }
    if (video.retryCount >= MAX_RETRY_ATTEMPTS) {
      throw Errors.validation({ retry: "سقف تلاش مجدد پر شد — فایل را دوباره بارگذاری کنید" });
    }
    video.retryCount += 1;
    video.mediaStatus = "processing";
    video.failedReason = null;
    video.updatedAt = Date.now();
    return { mediaStatus: "processing" };
  }
  throw Errors.internal();
}

/**
 * Editor publishes a video. Requires `mediaStatus === "ready"` (invariant #1)
 * and is idempotent (invariant #4).
 */
export async function publishVideo(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ published: boolean; publishedAt: string; alreadyPublished: boolean }> {
  if (!can(actor, "article.publish")) throw Errors.forbidden();
  const { videoId } = videoActionInput.parse(rawInput);
  if (isDevMagazineMode()) {
    const s = devMagazineStore;
    const video = s.videos.get(videoId);
    if (!video) throw Errors.notFound("ویدئو پیدا نشد");

    if (s.publishedVideoKeys.has(videoId)) {
      return {
        published: true,
        publishedAt: new Date(video.publishedAt ?? Date.now()).toISOString(),
        alreadyPublished: true,
      };
    }

    if (video.mediaStatus !== "ready") {
      throw Errors.validation({
        mediaStatus: "ویدئوی آماده‌نشده قابل انتشار نیست — ابتدا پردازش باید تمام شود",
      });
    }

    s.publishedVideoKeys.add(videoId);
    video.published = true;
    video.publishedAt = Date.now();
    video.updatedAt = Date.now();
    return {
      published: true,
      publishedAt: new Date(video.publishedAt).toISOString(),
      alreadyPublished: false,
    };
  }
  throw Errors.internal();
}

/** Stop a published video (editorial take-down; media stays on disk). */
export async function unpublishVideo(
  rawInput: unknown,
  actor: MagazineActor,
): Promise<{ published: boolean }> {
  if (!can(actor, "article.unpublish") && !can(actor, "article.publish")) {
    throw Errors.forbidden();
  }
  const { videoId } = videoActionInput.parse(rawInput);
  if (isDevMagazineMode()) {
    const video = devMagazineStore.videos.get(videoId);
    if (!video) throw Errors.notFound("ویدئو پیدا نشد");
    video.published = false;
    video.updatedAt = Date.now();
    return { published: false };
  }
  throw Errors.internal();
}

// ── Read models ──────────────────────────────────────────────────────────

export interface VideoView {
  id: string;
  slug: string;
  kind: "short" | "long";
  orientation: "vertical" | "landscape";
  title: string;
  caption: string | null;
  creatorLabel: string;
  mediaStatus: MediaStatus;
  mediaUrl: string | null;
  posterUrl: string | null;
  durationSec: number | null;
  captionsUrl: string | null;
  isSponsored: boolean;
  sponsorName: string | null;
  planId: string | null;
  leagueId: string | null;
  publishedAt: string | null;
}

function toView(v: DevVideo, creatorLabel: string): VideoView {
  return {
    id: v.id,
    slug: v.slug,
    kind: v.kind,
    orientation: v.orientation,
    title: v.title,
    caption: v.caption,
    creatorLabel,
    mediaStatus: v.mediaStatus,
    mediaUrl: v.mediaUrl,
    posterUrl: v.posterUrl,
    durationSec: v.durationSec,
    captionsUrl: v.captionsUrl,
    isSponsored: v.isSponsored,
    sponsorName: v.sponsorName,
    planId: v.planId,
    leagueId: v.leagueId,
    publishedAt: v.publishedAt ? new Date(v.publishedAt).toISOString() : null,
  };
}

function creatorLabelFor(isSponsored: boolean, sponsorName: string | null): string {
  if (isSponsored) return sponsorName ?? "محتوای حمایت‌شده";
  return "تحریریه پلن‌چیه؟";
}

/**
 * Public read: ONLY published AND media-ready videos are ever returned
 * (invariant #3). Empty otherwise.
 */
export async function listPublishedVideos(kind?: "short" | "long"): Promise<VideoView[]> {
  if (isDevMagazineMode()) {
    return [...devMagazineStore.videos.values()]
      .filter((v) => v.published && v.mediaStatus === "ready" && (!kind || v.kind === kind))
      .sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
      .map((v) => toView(v, creatorLabelFor(v.isSponsored, v.sponsorName)));
  }
  return [];
}

/** Public read by id — same rule: only published + ready. */
export async function getPublishedVideo(id: string): Promise<VideoView | null> {
  if (isDevMagazineMode()) {
    const v = devMagazineStore.videos.get(id);
    if (!v || !v.published || v.mediaStatus !== "ready") return null;
    return toView(v, creatorLabelFor(v.isSponsored, v.sponsorName));
  }
  return null;
}

/** Public read by slug — same rule: only published + ready. */
export async function getPublishedVideoBySlug(slug: string): Promise<VideoView | null> {
  if (isDevMagazineMode()) {
    const v = [...devMagazineStore.videos.values()].find((x) => x.slug === slug);
    if (!v || !v.published || v.mediaStatus !== "ready") return null;
    return toView(v, creatorLabelFor(v.isSponsored, v.sponsorName));
  }
  return null;
}

/**
 * Staff overview (admin/media manager) — every video with its media-cycle
 * state, including failed/processing ones, for the media library. Requires
 * media.reprocess.
 */
export async function listStaffVideos(actor: MagazineActor): Promise<VideoView[]> {
  if (!can(actor, "media.reprocess")) throw Errors.forbidden();
  if (isDevMagazineMode()) {
    return [...devMagazineStore.videos.values()]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((v) => toView(v, creatorLabelFor(v.isSponsored, v.sponsorName)));
  }
  return [];
}

// ── Dev demo seed ────────────────────────────────────────────────────────

/**
 * Video demo seed — DEV MODE ONLY, idempotent.
 *
 * Demonstrates the media cycle honestly (spec §8): one `ready` + published
 * short (backed by the real splash clip, clearly «نمونه»), one long still
 * `processing`, and one `failed` awaiting retry. Only the first is visible on
 * the public surface; the other two surface in the staff media library.
 */
export function seedVideoDemo(): void {
  if (!isDevMagazineMode()) return;
  const s = devMagazineStore;
  if (s.videos.size > 0) return;

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const ready: DevVideo = {
    id: devId("vid"),
    slug: "bafte-planchie",
    kind: "short",
    orientation: "vertical",
    title: "لحظه کوتاه: بافتِ پلن‌چیه؟",
    caption: "پنج ثانیه از هویت بصری — نمونهٔ توسعه",
    creatorId: "editorial",
    mediaStatus: "ready",
    mediaUrl: "/brand/video/demo-knit.mp4",
    posterUrl: null,
    durationSec: 5,
    captionsUrl: null,
    published: true,
    isSponsored: false,
    sponsorName: null,
    planId: null,
    leagueId: null,
    publishedAt: now - 1 * day,
    retryCount: 0,
    failedReason: null,
    createdAt: now - 2 * day,
    updatedAt: now - 1 * day,
  };

  const processing: DevVideo = {
    id: devId("vid"),
    slug: "one-night-in-tehran",
    kind: "long",
    orientation: "landscape",
    title: "روایت بلند: یک شب در تهران",
    caption: null,
    creatorId: "editorial",
    mediaStatus: "processing",
    mediaUrl: null,
    posterUrl: null,
    durationSec: null,
    captionsUrl: null,
    published: false,
    isSponsored: false,
    sponsorName: null,
    planId: null,
    leagueId: null,
    publishedAt: null,
    retryCount: 0,
    failedReason: null,
    createdAt: now - 1 * day,
    updatedAt: now - 2 * 60 * 60 * 1000,
  };

  const failed: DevVideo = {
    id: devId("vid"),
    slug: "bazaar-morning",
    kind: "short",
    orientation: "vertical",
    title: "لحظه کوتاه: بازار صبح",
    caption: null,
    creatorId: "editorial",
    mediaStatus: "failed",
    mediaUrl: null,
    posterUrl: null,
    durationSec: null,
    captionsUrl: null,
    published: false,
    isSponsored: false,
    sponsorName: null,
    planId: null,
    leagueId: null,
    publishedAt: null,
    retryCount: 1,
    failedReason: "کدک نامعتبر در پردازش — برای تلاش مجدد آماده است",
    createdAt: now - 1 * day,
    updatedAt: now - 1 * 60 * 60 * 1000,
  };

  s.videos.set(ready.id, ready);
  s.videos.set(processing.id, processing);
  s.videos.set(failed.id, failed);
  s.publishedVideoKeys.add(ready.id);
}
