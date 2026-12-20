/**
 * PR10 — memory media and album independence.
 *
 * The invariants under test: a photo is private-first, only the selected
 * memory's photo is published, and after revoking consent EVERY public entry
 * point — the page by id, the list, the original photo, the thumbnail, and an
 * old link — is closed, while the private copy and its photo survive.
 */
import { beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import {
  createMemory,
  submitMemoryForPublication,
  reviewMemory,
  revokeMemoryConsent,
  getPublishedMemory,
  listPublishedMemories,
  getMyMemory,
} from "./memory.usecase";
import {
  deleteMemoryMedia,
  getMemoryMediaForViewer,
  listMyMemoryMedia,
  memoryMediaUrl,
  parseMemoryMediaId,
  uploadMemoryMedia,
} from "./memory-media.usecase";
import { devResetMagazineStore } from "./dev-store";
import type { MagazineActor } from "./editorial.usecase";

const owner: MagazineActor = { userId: "u_owner", permissions: [] };
const other: MagazineActor = { userId: "u_other", permissions: [] };
const reviewer: MagazineActor = { userId: "u_review", permissions: ["story.review.submitted"] };

async function pngBytes(width = 64, height = 64): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 100, b: 50 } },
  })
    .png()
    .toBuffer();
}

async function makeMemoryWithPhoto() {
  const m = await createMemory({ title: "خاطره", body: "متن خصوصی" }, owner);
  const photo = await uploadMemoryMedia({ memoryId: m.id, bytes: await pngBytes() }, owner);
  return { memoryId: m.id, photo };
}

async function publish(memoryId: string, publicMedia: Array<{ kind: "photo"; url: string }>) {
  await submitMemoryForPublication(
    {
      memoryId,
      publicTitle: "نسخهٔ عمومی",
      publicBody: "متن عمومی",
      publicMedia,
      consent: true,
    },
    owner,
  );
  await reviewMemory({ memoryId, decision: "approve" }, reviewer);
}

describe("memory media — private first", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetMagazineStore();
  });

  it("uploading a photo never makes it public", async () => {
    const { memoryId, photo } = await makeMemoryWithPhoto();
    expect(await getPublishedMemory(memoryId)).toBeNull();
    expect(await getMemoryMediaForViewer(memoryId, photo.id, null)).toBeNull();
    expect(await getMemoryMediaForViewer(memoryId, photo.id, other.userId)).toBeNull();
  });

  it("the owner can always read their own photo", async () => {
    const { memoryId, photo } = await makeMemoryWithPhoto();
    const original = await getMemoryMediaForViewer(memoryId, photo.id, owner.userId);
    expect(original).not.toBeNull();
    expect(original?.mime).toBe("image/png");
    const thumb = await getMemoryMediaForViewer(memoryId, photo.id, owner.userId, "thumb");
    expect(thumb).not.toBeNull();
  });

  it("rejects a non-image and an oversized file", async () => {
    const m = await createMemory({ title: "خاطره", body: "متن" }, owner);
    await expect(
      uploadMemoryMedia({ memoryId: m.id, bytes: Buffer.from("not an image at all") }, owner),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(
      uploadMemoryMedia({ memoryId: m.id, bytes: Buffer.alloc(1_000_001, 1) }, owner),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("only the owner may upload or delete a photo (foreign id → 404)", async () => {
    const { memoryId, photo } = await makeMemoryWithPhoto();
    await expect(
      uploadMemoryMedia({ memoryId, bytes: await pngBytes() }, other),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      deleteMemoryMedia({ memoryId, mediaId: photo.id }, other),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("caps a memory at 12 photos", async () => {
    const m = await createMemory({ title: "خاطره", body: "متن" }, owner);
    const bytes = await pngBytes();
    for (let i = 0; i < 12; i += 1) {
      await uploadMemoryMedia({ memoryId: m.id, bytes }, owner);
    }
    await expect(uploadMemoryMedia({ memoryId: m.id, bytes }, owner)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });
});

describe("memory media — only the selected memory publishes", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetMagazineStore();
  });

  it("a published memory exposes only the photo in its consented snapshot", async () => {
    const a = await makeMemoryWithPhoto();
    const b = await makeMemoryWithPhoto();
    await publish(a.memoryId, [{ kind: "photo", url: a.photo.url }]);

    // The selected memory's photo is public.
    expect(await getMemoryMediaForViewer(a.memoryId, a.photo.id, null)).not.toBeNull();
    // The other memory is still private — its photo is not public.
    expect(await getMemoryMediaForViewer(b.memoryId, b.photo.id, null)).toBeNull();
    expect((await listPublishedMemories()).some((x) => x.id === b.memoryId)).toBe(false);
  });

  it("a photo not included in publicMedia stays private even when the memory is published", async () => {
    const { memoryId, photo } = await makeMemoryWithPhoto();
    await publish(memoryId, []);
    expect(await getPublishedMemory(memoryId)).not.toBeNull();
    expect(await getMemoryMediaForViewer(memoryId, photo.id, null)).toBeNull();
  });
});

describe("memory media — revoking consent closes every public entry point", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetMagazineStore();
  });

  it("closes the page, the list, the original, the thumbnail, and an old link", async () => {
    const { memoryId, photo } = await makeMemoryWithPhoto();
    await publish(memoryId, [{ kind: "photo", url: photo.url }]);

    // Before revoke: every public entry point is open.
    expect(await getPublishedMemory(memoryId)).not.toBeNull();
    expect((await listPublishedMemories()).some((x) => x.id === memoryId)).toBe(true);
    expect(await getMemoryMediaForViewer(memoryId, photo.id, null)).not.toBeNull();
    expect(await getMemoryMediaForViewer(memoryId, photo.id, null, "thumb")).not.toBeNull();

    await revokeMemoryConsent({ memoryId }, owner);

    // After revoke: every public entry point is closed.
    expect(await getPublishedMemory(memoryId)).toBeNull();
    expect((await listPublishedMemories()).some((x) => x.id === memoryId)).toBe(false);
    expect(await getMemoryMediaForViewer(memoryId, photo.id, null)).toBeNull();
    expect(await getMemoryMediaForViewer(memoryId, photo.id, null, "thumb")).toBeNull();
    // An old link is just the same route — still closed.
    expect(await getMemoryMediaForViewer(memoryId, photo.id, "u_stranger")).toBeNull();

    // The private copy and its photo survive for the owner.
    const mine = await getMyMemory(memoryId, owner.userId);
    expect(mine?.status).toBe("revoked");
    expect(mine?.body).toBe("متن خصوصی");
    expect(await getMemoryMediaForViewer(memoryId, photo.id, owner.userId)).not.toBeNull();
  });

  it("deleting a photo removes it from the public snapshot too", async () => {
    const { memoryId, photo } = await makeMemoryWithPhoto();
    await publish(memoryId, [{ kind: "photo", url: photo.url }]);
    await deleteMemoryMedia({ memoryId, mediaId: photo.id }, owner);
    expect(await getMemoryMediaForViewer(memoryId, photo.id, null)).toBeNull();
    expect(await getMemoryMediaForViewer(memoryId, photo.id, owner.userId)).toBeNull();
  });
});

describe("album independence from the consent seal", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetMagazineStore();
  });

  it("a private memory's photo still appears in the owner's album", async () => {
    const { memoryId, photo } = await makeMemoryWithPhoto();
    const album = await listMyMemoryMedia(owner.userId);
    expect(album.some((x) => x.memoryId === memoryId && x.url === photo.url)).toBe(true);
    // Another user's album never contains it.
    expect((await listMyMemoryMedia(other.userId)).some((x) => x.memoryId === memoryId)).toBe(false);
  });

  it("a revoked memory's photo still appears in the owner's album", async () => {
    const { memoryId, photo } = await makeMemoryWithPhoto();
    await publish(memoryId, [{ kind: "photo", url: photo.url }]);
    await revokeMemoryConsent({ memoryId }, owner);
    const album = await listMyMemoryMedia(owner.userId);
    expect(album.some((x) => x.memoryId === memoryId && x.url === photo.url)).toBe(true);
  });

  it("the canonical media URL round-trips through the parser", () => {
    const url = memoryMediaUrl("mem_1", "mm_2");
    expect(parseMemoryMediaId(url)).toBe("mm_2");
    expect(parseMemoryMediaId("/some/other/path")).toBeNull();
  });
});
