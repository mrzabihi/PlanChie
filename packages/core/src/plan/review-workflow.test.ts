import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  archivePlan,
  listPlanReviewQueue,
  publishPlan,
  reviewPlan,
} from "./index";
import {
  devCreatePlan,
  devGetPlan,
  devListPlansByHost,
  devListPublishedPublic,
} from "./dev-store";

/**
 * #30 — 6-state editorial review workflow (dev no-DB path). Covers the review
 * state machine (approve / request_revision / reject), the approved→published
 * hand-off (host or admin), archive (published → archived), curator category
 * scoping (SE01) and the discovery read-path leak guard.
 */

const HOST = "00000000-0000-4000-8000-0000000000aa";
const CURATOR = "00000000-0000-4000-8000-0000000000cc";
const ADMIN = "00000000-0000-4000-8000-0000000000dd";
const OTHER = "00000000-0000-4000-8000-0000000000bb";

/** A curator explicitly scoped to the seeded world — scope is now mandatory. */
const curatorCtx = () => ({ userId: CURATOR, role: "curator", reviewWorlds: ["فرهنگ"] });

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  // Isolate each test from the global in-memory dev plan store.
  const g = globalThis as unknown as { __planchieDevPlanStore?: unknown };
  delete g.__planchieDevPlanStore;
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

function seedPlan(overrides: Record<string, unknown> = {}) {
  return devCreatePlan({
    hostId: HOST,
    title: "پلن تست",
    description: "توضیح تست",
    world: "فرهنگ",
    deliveryMode: "onsite",
    visibility: "public",
    priceModel: "free",
    joinPolicy: "open",
    hostModel: "individual",
    status: "pending_review",
    capacity: 10,
    ...overrides,
  });
}

describe("review state machine", () => {
  it("curator approves pending_review → approved", async () => {
    const p = seedPlan();
    const result = await reviewPlan(p.id, "approve", undefined, curatorCtx());
    expect(result.status).toBe("approved");
    expect(devGetPlan(p.id)?.status).toBe("approved");
  });

  it("request_revision requires a non-empty note", async () => {
    const p = seedPlan();
    await expect(
      reviewPlan(p.id, "request_revision", undefined, curatorCtx()),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(
      reviewPlan(p.id, "request_revision", "   ", curatorCtx()),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("request_revision stores the curator note and moves to needs_revision", async () => {
    const p = seedPlan();
    const result = await reviewPlan(p.id, "request_revision", "مکان دقیق را کامل کن", curatorCtx());
    expect(result.status).toBe("needs_revision");
    expect(devGetPlan(p.id)?.status).toBe("needs_revision");
    expect(devGetPlan(p.id)?.reviewNote).toBe("مکان دقیق را کامل کن");
  });

  it("curator rejects pending_review → rejected", async () => {
    const p = seedPlan();
    const result = await reviewPlan(p.id, "reject", undefined, curatorCtx());
    expect(result.status).toBe("rejected");
    expect(devGetPlan(p.id)?.status).toBe("rejected");
  });

  it("reviewing a plan no longer pending_review is a conflict", async () => {
    const p = seedPlan();
    await reviewPlan(p.id, "approve", undefined, curatorCtx());
    await expect(
      reviewPlan(p.id, "approve", undefined, curatorCtx()),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("non-reviewer (plain user) cannot review", async () => {
    const p = seedPlan();
    await expect(
      reviewPlan(p.id, "approve", undefined, { userId: OTHER, role: "member" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("curator category scoping (SE01)", () => {
  it("scoped curator cannot act on a plan outside their worlds", async () => {
    const p = seedPlan({ world: "طبیعت" });
    await expect(
      reviewPlan(p.id, "approve", undefined, {
        userId: CURATOR,
        role: "curator",
        reviewWorlds: ["فرهنگ"],
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("scoped curator can act on a plan inside their worlds", async () => {
    const p = seedPlan({ world: "فرهنگ" });
    await expect(
      reviewPlan(p.id, "approve", undefined, {
        userId: CURATOR,
        role: "curator",
        reviewWorlds: ["فرهنگ"],
      }),
    ).resolves.toMatchObject({ status: "approved" });
  });

  it("admin bypasses category scoping", async () => {
    const p = seedPlan({ world: "طبیعت" });
    await expect(
      reviewPlan(p.id, "approve", undefined, {
        userId: ADMIN,
        role: "admin",
        reviewWorlds: ["فرهنگ"],
      }),
    ).resolves.toMatchObject({ status: "approved" });
  });

  it("unscoped curator (null reviewWorlds) reviews nothing — fail closed", async () => {
    const p = seedPlan({ world: "فرهنگ" });
    await expect(
      reviewPlan(p.id, "approve", undefined, { userId: CURATOR, role: "curator" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      reviewPlan(p.id, "approve", undefined, {
        userId: CURATOR,
        role: "curator",
        reviewWorlds: [],
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    // The plan is untouched.
    expect(devGetPlan(p.id)?.status).toBe("pending_review");
  });
});

describe("approved → published hand-off", () => {
  it("host publishes their approved plan straight to published", async () => {
    const p = seedPlan({ status: "approved" });
    const result = await publishPlan(p.id, { userId: HOST });
    expect(result.outcome).toBe("published");
    expect(devGetPlan(p.id)?.status).toBe("published");
    expect(devGetPlan(p.id)?.publishedAt).not.toBeNull();
    expect(devGetPlan(p.id)?.reviewNote).toBeNull();
  });

  it("admin publishes an approved plan they do not host", async () => {
    const p = seedPlan({ status: "approved" });
    const result = await publishPlan(p.id, { userId: ADMIN, role: "admin" });
    expect(result.outcome).toBe("published");
    expect(devGetPlan(p.id)?.status).toBe("published");
  });

  it("non-host, non-admin cannot publish an approved plan", async () => {
    const p = seedPlan({ status: "approved" });
    await expect(publishPlan(p.id, { userId: OTHER })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

describe("archive", () => {
  it("host archives a published plan → archived (keeps published_at)", async () => {
    const p = seedPlan({ status: "published" });
    const result = await archivePlan(p.id, { userId: HOST });
    expect(result.status).toBe("archived");
    expect(devGetPlan(p.id)?.status).toBe("archived");
  });

  it("admin archives a published plan they do not host", async () => {
    const p = seedPlan({ status: "published" });
    await expect(
      archivePlan(p.id, { userId: ADMIN, role: "admin" }),
    ).resolves.toMatchObject({ status: "archived" });
  });

  it("only published plans can be archived", async () => {
    const p = seedPlan({ status: "draft" });
    await expect(archivePlan(p.id, { userId: HOST })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("non-host cannot archive", async () => {
    const p = seedPlan({ status: "published" });
    await expect(archivePlan(p.id, { userId: OTHER })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

describe("review queue + read-path leak", () => {
  it("listPlanReviewQueue returns only pending_review, scoped to the reviewer", async () => {
    seedPlan({ title: "در حوزه", world: "فرهنگ", status: "pending_review" });
    seedPlan({ title: "خارج از حوزه", world: "طبیعت", status: "pending_review" });
    seedPlan({ title: "تأییدشده", world: "فرهنگ", status: "approved" });

    const queue = await listPlanReviewQueue({
      userId: CURATOR,
      role: "curator",
      reviewWorlds: ["فرهنگ"],
    });
    expect(queue).toHaveLength(1);
    expect(queue[0]?.title).toBe("در حوزه");
  });

  it("unpublished states never surface on the public discovery read path", async () => {
    // One published plan (via the real approved→published hand-off) is the
    // only thing discovery may show.
    const live = seedPlan({ title: "منتشر", status: "approved" });
    await publishPlan(live.id, { userId: HOST });
    seedPlan({ title: "نیازمند اصلاح", status: "needs_revision" });
    seedPlan({ title: "تأییدشده", status: "approved" });
    seedPlan({ title: "ردشده", status: "rejected" });
    seedPlan({ title: "بایگانی", status: "archived" });

    const visible = devListPublishedPublic();
    expect(visible).toHaveLength(1);
    expect(visible[0]?.title).toBe("منتشر");
  });

  it("review does not leak into host's plan list count", async () => {
    const before = devListPlansByHost(HOST).length;
    const p = seedPlan();
    await reviewPlan(p.id, "approve", undefined, curatorCtx());
    // Reviewing never creates nor removes a plan.
    expect(devListPlansByHost(HOST).length).toBe(before + 1);
  });
});
