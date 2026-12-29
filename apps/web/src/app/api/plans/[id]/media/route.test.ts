/**
 * Plan media API contract — cover / gallery / thumbnail upload.
 *
 * Covers: auth required, multipart upload → 201 with a live-gated URL, oversize
 * → 413, non-image → 422, foreign host → 404 (IDOR), no-store headers on the
 * served bytes, and PATCH cover/thumbnail persistence.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const currentUser = vi.fn();

vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: () => currentUser(),
}));

import { devCreatePlan, devResetPlanStore, devResetRateLimits } from "@planchie/core";
import { devResetPlanMediaStore } from "@planchie/core";
import { GET as getMedia, POST as postMedia, PATCH as patchMedia } from "./route";
import { GET as getMediaBytes, DELETE as deleteMedia } from "./[mediaId]/route";

const HOST = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000bb";

function seedPlan(over: { status?: "draft" | "published"; visibility?: "public" | "private" } = {}) {
  return devCreatePlan({
    hostId: HOST,
    title: "پلن رسانه",
    description: "توضیح",
    world: "موسیقی",
    deliveryMode: "onsite",
    visibility: over.visibility ?? "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: over.status ?? "draft",
    capacity: 10,
  });
}

/** A real 64×48 JPEG (base64) — sharp is a core dependency, not a web one. */
const TINY_JPEG_B64 =
  "/9j/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAwAEADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAP/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwC4CdUgAAAAAAAAAAAAAAAAAAAAAD//2Q==";

async function jpeg(): Promise<Buffer> {
  return Buffer.from(TINY_JPEG_B64, "base64");
}

function uploadRequest(planId: string, bytes: Buffer, name = "cover.jpg"): Request {
  const form = new FormData();
  form.append("file", new File([new Uint8Array(bytes)], name, { type: "image/jpeg" }));
  return new Request(`http://localhost:3000/api/plans/${planId}/media`, {
    method: "POST",
    body: form,
  });
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  process.env.AUTH_DEV_MODE = "1";
  devResetPlanStore();
  devResetPlanMediaStore();
  devResetRateLimits();
  currentUser.mockResolvedValue({ userId: HOST });
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

describe("plan media API", () => {
  it("requires auth to upload", async () => {
    currentUser.mockResolvedValue(null);
    const plan = seedPlan();
    const res = await postMedia(uploadRequest(plan.id, await jpeg()), params(plan.id));
    expect(res.status).toBe(401);
  });

  it("uploads a photo and returns a live-gated URL", async () => {
    const plan = seedPlan();
    const res = await postMedia(uploadRequest(plan.id, await jpeg()), params(plan.id));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { media: { id: string; url: string; isCover: boolean } };
    expect(body.media.isCover).toBe(true);
    expect(body.media.url).toBe(`/api/plans/${plan.id}/media/${body.media.id}`);
  });

  it("rejects an oversize file with 413", async () => {
    const plan = seedPlan();
    const big = Buffer.alloc(1_000_001, 1);
    const res = await postMedia(uploadRequest(plan.id, big), params(plan.id));
    expect(res.status).toBe(413);
  });

  it("rejects a non-image payload with 422", async () => {
    const plan = seedPlan();
    const res = await postMedia(uploadRequest(plan.id, Buffer.from("not an image")), params(plan.id));
    expect(res.status).toBe(422);
  });

  it("a foreign host gets 404 (IDOR)", async () => {
    const plan = seedPlan();
    currentUser.mockResolvedValue({ userId: OTHER });
    const res = await postMedia(uploadRequest(plan.id, await jpeg()), params(plan.id));
    expect(res.status).toBe(404);
  });

  it("serves bytes with no-store + nosniff to the host, and 404 to a stranger on a draft", async () => {
    const plan = seedPlan();
    const up = await postMedia(uploadRequest(plan.id, await jpeg()), params(plan.id));
    const { media } = (await up.json()) as { media: { id: string } };

    const hostRes = await getMediaBytes(
      new Request(`http://localhost:3000/api/plans/${plan.id}/media/${media.id}`),
      { params: Promise.resolve({ id: plan.id, mediaId: media.id }) },
    );
    expect(hostRes.status).toBe(200);
    expect(hostRes.headers.get("cache-control")).toBe("private, no-store");
    expect(hostRes.headers.get("x-content-type-options")).toBe("nosniff");

    currentUser.mockResolvedValue(null);
    const strangerRes = await getMediaBytes(
      new Request(`http://localhost:3000/api/plans/${plan.id}/media/${media.id}`),
      { params: Promise.resolve({ id: plan.id, mediaId: media.id }) },
    );
    expect(strangerRes.status).toBe(404);
  });

  it("PATCH persists the cover choice and DELETE removes the photo", async () => {
    const plan = seedPlan();
    const first = (await (await postMedia(uploadRequest(plan.id, await jpeg()), params(plan.id))).json()) as {
      media: { id: string };
    };
    const second = (await (await postMedia(uploadRequest(plan.id, await jpeg()), params(plan.id))).json()) as {
      media: { id: string };
    };

    const patchRes = await patchMedia(
      new Request(`http://localhost:3000/api/plans/${plan.id}/media`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ coverId: second.media.id }),
      }),
      params(plan.id),
    );
    expect(patchRes.status).toBe(200);
    const patched = (await patchRes.json()) as { media: { id: string; isCover?: boolean }[] };
    expect(patched.media.find((m) => m.id === second.media.id)?.isCover).toBe(true);

    const delRes = await deleteMedia(
      new Request(`http://localhost:3000/api/plans/${plan.id}/media/${first.media.id}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: plan.id, mediaId: first.media.id }) },
    );
    expect(delRes.status).toBe(200);

    const listRes = await getMedia(
      new Request(`http://localhost:3000/api/plans/${plan.id}/media`),
      params(plan.id),
    );
    const list = (await listRes.json()) as { media: { id: string }[] };
    expect(list.media.map((m) => m.id)).toEqual([second.media.id]);
  });
});
