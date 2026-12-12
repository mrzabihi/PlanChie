/**
 * Memory studio tests (PlanChie-Magazine-CLI.md §7 + acceptance §14 #4/#5).
 *
 * The invariants under test: private-first by construction, explicit consent
 * required for publication, private edits never leak into the public snapshot,
 * and a private memory is unreachable by id/list/search even when its id is
 * known. Revoking consent removes the public version while the private copy
 * stays intact.
 */
import { describe, expect, it, beforeEach } from "vitest";
import {
  createMemory,
  updateMemoryPrivate,
  submitMemoryForPublication,
  reviewMemory,
  revokeMemoryConsent,
  listMyMemories,
  getMyMemory,
  listPublishedMemories,
  getPublishedMemory,
} from "./memory.usecase";
import type { MagazineActor } from "./editorial.usecase";

const owner: MagazineActor = { userId: "u_owner", permissions: [] };
const other: MagazineActor = { userId: "u_other", permissions: [] };
const reviewer: MagazineActor = { userId: "u_review", permissions: ["story.review.submitted"] };

const make = (over: Record<string, unknown> = {}) => ({
  title: "خاطرهٔ من",
  body: "متن خصوصی خاطره.",
  ...over,
});

async function createAndPublish(over: Record<string, unknown> = {}) {
  const m = await createMemory(make(over), owner);
  await submitMemoryForPublication(
    {
      memoryId: m.id,
      publicTitle: "نسخهٔ عمومی",
      publicBody: "متن عمومیِ پاک‌شده.",
      consent: true,
    },
    owner,
  );
  await reviewMemory({ memoryId: m.id, decision: "approve" }, reviewer);
  return m;
}

describe("memory studio", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
  });

  it("first save is private-first with no consent snapshot", async () => {
    const m = await createMemory(make(), owner);
    expect(m.status).toBe("private");
    const mine = await getMyMemory(m.id, owner.userId);
    expect(mine).not.toBeNull();
    expect(mine?.status).toBe("private");
    expect(mine?.consentVersionNo).toBe(0);
    expect(mine?.consentAt).toBeNull();
  });

  it("creating without an authenticated user is forbidden", async () => {
    await expect(createMemory(make(), { userId: "", permissions: [] })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("audience 'public' alone never publishes — submit+consent is required", async () => {
    const m = await createMemory(make({ audience: "public" }), owner);
    expect((await listPublishedMemories()).some((x) => x.id === m.id)).toBe(false);
    expect(await getPublishedMemory(m.id)).toBeNull();
  });

  it("submit requires explicit consent === true", async () => {
    const m = await createMemory(make(), owner);
    await expect(
      submitMemoryForPublication(
        { memoryId: m.id, publicTitle: "t", publicBody: "b" },
        owner,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(
      submitMemoryForPublication(
        { memoryId: m.id, publicTitle: "t", publicBody: "b", consent: false },
        owner,
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("happy path: private → submit(consent) → review → published and public", async () => {
    const m = await createAndPublish();
    const pub = await getPublishedMemory(m.id);
    expect(pub).not.toBeNull();
    expect(pub?.publicTitle).toBe("نسخهٔ عمومی");
    expect(pub?.consentVersionNo).toBe(1);
    // The public view must NOT carry the private copy.
    expect((pub as { body?: string }).body).toBeUndefined();
    expect((await listPublishedMemories()).some((x) => x.id === m.id)).toBe(true);
  });

  it("private memory is unreachable publicly even by exact id", async () => {
    const m = await createMemory(make(), owner);
    expect(await getPublishedMemory(m.id)).toBeNull();
    expect((await listPublishedMemories()).some((x) => x.id === m.id)).toBe(false);
  });

  it("editing the private copy never changes the public snapshot", async () => {
    const m = await createAndPublish();
    await updateMemoryPrivate(
      { memoryId: m.id, body: "متن خصوصیِ ویرایش‌شده — نباید عمومی شود." },
      owner,
    );
    const pub = await getPublishedMemory(m.id);
    expect(pub?.publicBody).toBe("متن عمومیِ پاک‌شده.");
    const mine = await getMyMemory(m.id, owner.userId);
    expect(mine?.body).toBe("متن خصوصیِ ویرایش‌شده — نباید عمومی شود.");
  });

  it("revoking consent removes the public version but keeps the private copy", async () => {
    const m = await createAndPublish();
    await revokeMemoryConsent({ memoryId: m.id }, owner);
    expect(await getPublishedMemory(m.id)).toBeNull();
    expect((await listPublishedMemories()).some((x) => x.id === m.id)).toBe(false);
    const mine = await getMyMemory(m.id, owner.userId);
    expect(mine).not.toBeNull();
    expect(mine?.status).toBe("revoked");
    expect(mine?.body).toBe("متن خصوصی خاطره.");
  });

  it("ownership gates: another user cannot read, edit, submit, or revoke", async () => {
    const m = await createMemory(make(), owner);
    expect(await getMyMemory(m.id, other.userId)).toBeNull();
    expect((await listMyMemories(other.userId)).some((x) => x.id === m.id)).toBe(false);
    await expect(
      updateMemoryPrivate({ memoryId: m.id, body: "x" }, other),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      submitMemoryForPublication(
        { memoryId: m.id, publicTitle: "t", publicBody: "b", consent: true },
        other,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(revokeMemoryConsent({ memoryId: m.id }, other)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("review requires story.review.submitted permission", async () => {
    const m = await createMemory(make(), owner);
    await submitMemoryForPublication(
      { memoryId: m.id, publicTitle: "t", publicBody: "b", consent: true },
      owner,
    );
    await expect(reviewMemory({ memoryId: m.id, decision: "approve" }, owner)).rejects.toMatchObject(
      { code: "FORBIDDEN" },
    );
  });

  it("review only applies to submitted memories", async () => {
    const m = await createMemory(make(), owner);
    await expect(
      reviewMemory({ memoryId: m.id, decision: "approve" }, reviewer),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });
});
