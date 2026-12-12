/**
 * Video media-cycle tests (PlanChie-Magazine-CLI.md §8).
 *
 * The invariant under test is the media cycle: a video can never be published
 * until its file is `ready`, and public reads expose only published+ready
 * videos. Publishing is idempotent; retry from failure is bounded.
 */
import { describe, expect, it, beforeEach } from "vitest";
import {
  registerVideo,
  markVideoProcessing,
  markVideoReady,
  markVideoFailed,
  retryVideo,
  publishVideo,
  unpublishVideo,
  listPublishedVideos,
  getPublishedVideo,
  listStaffVideos,
} from "./video.usecase";
import type { MagazineActor } from "./editorial.usecase";

const author: MagazineActor = {
  userId: "u_author",
  permissions: ["article.create", "media.upload"],
};
const mediaManager: MagazineActor = {
  userId: "u_media",
  permissions: ["media.reprocess"],
};
const editor: MagazineActor = {
  userId: "u_editor",
  permissions: ["article.publish", "media.reprocess"],
};

const input = (over: Record<string, unknown> = {}) => ({
  title: "لحظه کوتاه: قهوه در بازار بزرگ",
  slug: `vid-${Math.random().toString(36).slice(2, 9)}`,
  kind: "short" as const,
  orientation: "vertical" as const,
  ...over,
});

const readyInput = (videoId: string, over: Record<string, unknown> = {}) => ({
  videoId,
  mediaUrl: "https://cdn.example.com/v.mp4",
  posterUrl: "https://cdn.example.com/p.jpg",
  durationSec: 30,
  ...over,
});

describe("video media cycle", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
  });

  it("register starts in `uploading` and is not publishable", async () => {
    const v = await registerVideo(input(), author);
    expect(v.mediaStatus).toBe("uploading");
    await expect(
      publishVideo({ videoId: v.id }, editor),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("happy cycle: uploading → processing → ready → published → listed", async () => {
    const v = await registerVideo(input(), author);
    await markVideoProcessing({ videoId: v.id }, mediaManager);
    await markVideoReady(readyInput(v.id), mediaManager);
    await publishVideo({ videoId: v.id }, editor);

    const listed = await listPublishedVideos("short");
    expect(listed.some((x) => x.id === v.id)).toBe(true);
    const one = await getPublishedVideo(v.id);
    expect(one).not.toBeNull();
    expect(one?.mediaUrl).toBe("https://cdn.example.com/v.mp4");
    expect(one?.durationSec).toBe(30);
  });

  it("markVideoReady requires a real mediaUrl (no ready without a source)", async () => {
    const v = await registerVideo(input(), author);
    await expect(
      markVideoReady({ videoId: v.id, durationSec: 30 }, mediaManager),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("public reads expose ONLY published + ready (never failed/unpublished)", async () => {
    const ready = await registerVideo(input(), author);
    await markVideoReady(readyInput(ready.id), mediaManager);
    await publishVideo({ videoId: ready.id }, editor);

    const unpublished = await registerVideo(input(), author);
    await markVideoReady(readyInput(unpublished.id), mediaManager);

    const failed = await registerVideo(input(), author);
    await markVideoFailed({ videoId: failed.id, reason: "کدک" }, mediaManager);

    const listed = await listPublishedVideos();
    const ids = listed.map((x) => x.id);
    expect(ids).toContain(ready.id);
    expect(ids).not.toContain(unpublished.id);
    expect(ids).not.toContain(failed.id);
    expect(await getPublishedVideo(failed.id)).toBeNull();
  });

  it("publishing is idempotent — the same video publishes once", async () => {
    const v = await registerVideo(input(), author);
    await markVideoReady(readyInput(v.id), mediaManager);
    const first = await publishVideo({ videoId: v.id }, editor);
    const second = await publishVideo({ videoId: v.id }, editor);
    expect(first.alreadyPublished).toBe(false);
    expect(second.alreadyPublished).toBe(true);
    const listed = await listPublishedVideos();
    expect(listed.filter((x) => x.id === v.id)).toHaveLength(1);
  });

  it("retry from failure is bounded (MAX_RETRY_ATTEMPTS)", async () => {
    const v = await registerVideo(input(), author);
    await markVideoFailed({ videoId: v.id, reason: "مشکل پردازش" }, mediaManager);
    // Exhaust retries.
    await retryVideo({ videoId: v.id }, mediaManager);
    await markVideoFailed({ videoId: v.id, reason: "باز هم خطا" }, mediaManager);
    await retryVideo({ videoId: v.id }, mediaManager);
    await markVideoFailed({ videoId: v.id, reason: "خطا سوم" }, mediaManager);
    await retryVideo({ videoId: v.id }, mediaManager);
    await markVideoFailed({ videoId: v.id, reason: "خطا چهارم" }, mediaManager);
    await expect(
      retryVideo({ videoId: v.id }, mediaManager),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("retry only applies to failed videos", async () => {
    const v = await registerVideo(input(), author);
    await expect(
      retryVideo({ videoId: v.id }, mediaManager),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("permission gates: author cannot drive processing or publish", async () => {
    const v = await registerVideo(input(), author);
    await expect(
      markVideoReady(readyInput(v.id), author),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await markVideoReady(readyInput(v.id), mediaManager);
    await expect(
      publishVideo({ videoId: v.id }, author),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("listStaffVideos requires media.reprocess and shows every state", async () => {
    const v = await registerVideo(input(), author);
    await expect(listStaffVideos(author)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const staff = await listStaffVideos(mediaManager);
    expect(staff.some((x) => x.id === v.id)).toBe(true);
    expect(staff.find((x) => x.id === v.id)?.mediaStatus).toBe("uploading");
  });

  it("unpublish stops a video and removes it from public reads", async () => {
    const v = await registerVideo(input(), author);
    await markVideoReady(readyInput(v.id), mediaManager);
    await publishVideo({ videoId: v.id }, editor);
    await unpublishVideo({ videoId: v.id }, editor);
    expect(await getPublishedVideo(v.id)).toBeNull();
  });
});
