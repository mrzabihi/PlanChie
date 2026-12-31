import { afterEach, beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { createDraftPlan } from "./create-draft.usecase";
import { devGetPlan } from "./dev-store";
import {
  PLAN_MEDIA_MAX,
  deletePlanMedia,
  devResetPlanMediaStore,
  getPlanMediaBlob,
  listPlanMedia,
  setPlanThumbnail,
  uploadPlanMedia,
} from "./plan-media.usecase";

const HOST = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000bb";

async function jpeg(width = 800, height = 600): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 60 } } })
    .jpeg({ quality: 80 })
    .toBuffer();
}

async function makePlan(): Promise<string> {
  const { id } = await createDraftPlan(
    { title: "پلن تست رسانه", deliveryMode: "onsite" },
    { userId: HOST },
  );
  return id;
}

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetPlanMediaStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

describe("plan media — upload", () => {
  it("stores a valid JPEG, derives a 480px thumbnail, and sets it as cover", async () => {
    const planId = await makePlan();
    const media = await uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: HOST });

    expect(media.kind).toBe("photo");
    expect(media.isCover).toBe(true);
    expect(media.url).toBe(`/api/plans/${planId}/media/${media.id}`);

    const original = getPlanMediaBlob(planId, media.id, "original");
    const thumb = getPlanMediaBlob(planId, media.id, "thumb");
    expect(original?.mime).toBe("image/jpeg");
    expect(thumb?.mime).toBe("image/webp");
    const meta = await sharp(thumb!.data).metadata();
    expect(meta.width).toBe(480);

    expect(devGetPlan(planId)?.artChoice).toEqual({ kind: "upload", key: media.id });
  });

  it("a second upload does not steal the cover", async () => {
    const planId = await makePlan();
    const first = await uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: HOST });
    const second = await uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: HOST });

    expect(second.isCover).toBe(false);
    expect(devGetPlan(planId)?.artChoice).toEqual({ kind: "upload", key: first.id });
    expect(listPlanMedia(planId)).toHaveLength(2);
  });

  it("rejects a non-image payload", async () => {
    const planId = await makePlan();
    await expect(
      uploadPlanMedia({ planId, bytes: Buffer.from("not an image at all") }, { userId: HOST }),
    ).rejects.toThrow();
  });

  it("rejects a foreign host with 404 (IDOR)", async () => {
    const planId = await makePlan();
    await expect(
      uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: OTHER }),
    ).rejects.toMatchObject({ httpStatus: 404 });
  });

  it("enforces the per-plan media cap", async () => {
    const planId = await makePlan();
    const bytes = await jpeg(64, 64);
    for (let i = 0; i < PLAN_MEDIA_MAX; i++) {
      await uploadPlanMedia({ planId, bytes }, { userId: HOST });
    }
    await expect(uploadPlanMedia({ planId, bytes }, { userId: HOST })).rejects.toThrow();
  });
});

describe("plan media — cover, thumbnail, delete", () => {
  it("deleting the cover promotes the next photo", async () => {
    const planId = await makePlan();
    const first = await uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: HOST });
    const second = await uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: HOST });

    deletePlanMedia({ planId, mediaId: first.id }, { userId: HOST });

    expect(devGetPlan(planId)?.artChoice).toEqual({ kind: "upload", key: second.id });
    expect(listPlanMedia(planId).map((m) => m.id)).toEqual([second.id]);
  });

  it("deleting the last photo falls back to auto", async () => {
    const planId = await makePlan();
    const only = await uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: HOST });
    deletePlanMedia({ planId, mediaId: only.id }, { userId: HOST });
    expect(devGetPlan(planId)?.artChoice).toEqual({ kind: "auto" });
    expect(listPlanMedia(planId)).toHaveLength(0);
  });

  it("a foreign host cannot delete (404)", async () => {
    const planId = await makePlan();
    const media = await uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: HOST });
    expect(() => deletePlanMedia({ planId, mediaId: media.id }, { userId: OTHER })).toThrow();
    expect(listPlanMedia(planId)).toHaveLength(1);
  });

  it("sets and clears an explicit thumbnail only from the gallery", async () => {
    const planId = await makePlan();
    const first = await uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: HOST });
    const second = await uploadPlanMedia({ planId, bytes: await jpeg() }, { userId: HOST });

    setPlanThumbnail(planId, second.id, { userId: HOST });
    expect(listPlanMedia(planId).find((m) => m.id === second.id)?.isCover).toBe(false);

    expect(() => setPlanThumbnail(planId, "pm_missing", { userId: HOST })).toThrow();
    setPlanThumbnail(planId, null, { userId: HOST });
    expect(first.id).toBeTruthy();
  });
});
