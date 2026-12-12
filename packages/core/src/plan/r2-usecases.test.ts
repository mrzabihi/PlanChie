import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDraftPlan, publishPlan, updateDraftPlan, cancelPlan, createReport } from "./index";
import { devGetPlan, devListReportsByPlan } from "./dev-store";

/**
 * R2 use-case tests (dev no-DB path — the same logic the DB path runs,
 * with the conditional-UPDATE semantics mirrored in devTransitionPlanStatus).
 *
 * Covers the R2 gate: 12-combination matrix, RC9 double-submit, authz,
 * paid-stays-draft, publish flow (D11), report base.
 */

const HOST = "00000000-0000-4000-8000-0000000000aa";
const OTHER = "00000000-0000-4000-8000-0000000000bb";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

async function makePlan(overrides: Record<string, unknown> = {}) {
  const { id } = await createDraftPlan(
    {
      title: "پلن تست",
      deliveryMode: "onsite",
      ...overrides,
    },
    { userId: HOST },
  );
  return id;
}

describe("CREATE-008 — 12-combination matrix", () => {
  const combos: { vis: string; price: string; join: string }[] = [];
  for (const vis of ["public", "private"]) {
    for (const price of ["free", "paid"]) {
      for (const join of ["open", "approval", "invite_only"]) {
        combos.push({ vis, price, join });
      }
    }
  }

  it.each(combos)("accepts %s × %s × %s", async ({ vis, price, join }) => {
    const id = await makePlan({
      visibility: vis,
      priceModel: price,
      joinPolicy: join,
      // paid requires explicit capacity (D5)
      capacity: price === "paid" ? 10 : null,
    });
    const p = devGetPlan(id);
    expect(p).not.toBeNull();
    expect(p?.visibility).toBe(vis);
    expect(p?.priceModel).toBe(price);
    expect(p?.joinPolicy).toBe(join);
    expect(p?.status).toBe("draft");
  });

  it("rejects paid + unlimited capacity (D5)", async () => {
    await expect(
      makePlan({ priceModel: "paid", capacity: null }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });
});

describe("publish flow (D11)", () => {
  it("public plan → pending_review", async () => {
    const id = await makePlan({ visibility: "public" });
    const result = await publishPlan(id, { userId: HOST });
    expect(result.outcome).toBe("pending_review");
    expect(devGetPlan(id)?.status).toBe("pending_review");
    expect(devGetPlan(id)?.publishedAt).toBeNull();
  });

  it("private plan → published directly with published_at", async () => {
    const id = await makePlan({ visibility: "private" });
    const result = await publishPlan(id, { userId: HOST });
    expect(result.outcome).toBe("published");
    expect(devGetPlan(id)?.status).toBe("published");
    expect(devGetPlan(id)?.publishedAt).not.toBeNull();
  });

  it("paid plan cannot publish until R5", async () => {
    const id = await makePlan({ priceModel: "paid", capacity: 10 });
    await expect(publishPlan(id, { userId: HOST })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    expect(devGetPlan(id)?.status).toBe("draft");
  });

  it("second publish is idempotent (already_published)", async () => {
    const id = await makePlan({ visibility: "private" });
    await publishPlan(id, { userId: HOST });
    const second = await publishPlan(id, { userId: HOST });
    expect(second.outcome).toBe("already_published");
    expect(second.status).toBe("published");
  });
});

describe("CREATE-009 / RC9 — double-submit publish", () => {
  it("two concurrent publishes → exactly one publication", async () => {
    const id = await makePlan({ visibility: "private" });
    const [a, b] = await Promise.all([
      publishPlan(id, { userId: HOST }),
      publishPlan(id, { userId: HOST }),
    ]);
    const outcomes = [a.outcome, b.outcome].sort();
    // Exactly one real publication; the other is an idempotent replay.
    expect(outcomes).toEqual(["already_published", "published"]);
    const p = devGetPlan(id);
    expect(p?.status).toBe("published");
    expect(p?.publishedAt).not.toBeNull();
  });
});

describe("authorization", () => {
  it("non-host cannot publish", async () => {
    const id = await makePlan();
    await expect(publishPlan(id, { userId: OTHER })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("non-host cannot update", async () => {
    const id = await makePlan();
    await expect(
      updateDraftPlan(id, { title: "عنوان متجاوزانه" }, { userId: OTHER }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("non-host cannot cancel", async () => {
    const id = await makePlan({ visibility: "private" });
    await publishPlan(id, { userId: HOST });
    await expect(cancelPlan(id, { userId: OTHER })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("admin can cancel a plan they do not host", async () => {
    const id = await makePlan({ visibility: "private" });
    await publishPlan(id, { userId: HOST });
    await expect(
      cancelPlan(id, { userId: OTHER, role: "admin" }),
    ).resolves.toMatchObject({ id });
    expect(devGetPlan(id)?.status).toBe("cancelled");
  });
});

describe("update draft", () => {
  it("host updates schedule and location", async () => {
    const id = await makePlan();
    await updateDraftPlan(
      id,
      {
        startsAt: "2026-12-20T17:00:00.000Z",
        endsAt: "2026-12-20T20:00:00.000Z",
        location: { venueName: "کافه نمونه", addressBand: "تهران، شمال شهر" },
      },
      { userId: HOST },
    );
    const p = devGetPlan(id);
    expect(p?.startsAt).toBe("2026-12-20T17:00:00.000Z");
    expect(p?.location?.venueName).toBe("کافه نمونه");
  });

  it("non-draft plans are rejected", async () => {
    const id = await makePlan({ visibility: "private" });
    await publishPlan(id, { userId: HOST });
    await expect(
      updateDraftPlan(id, { title: "عنوان جدید" }, { userId: HOST }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});

describe("location coordinates (Neshan picker)", () => {
  it("create-draft preserves venue + lat/lng", async () => {
    const { id } = await createDraftPlan(
      {
        title: "پلن نقشه‌دار",
        deliveryMode: "onsite",
        location: {
          venueName: "پارک ملت",
          addressBand: "تهران، ولنجک",
          lat: 35.779,
          lng: 51.406,
        },
      },
      { userId: HOST },
    );
    const p = devGetPlan(id);
    expect(p?.location?.venueName).toBe("پارک ملت");
    expect(p?.location?.lat).toBe(35.779);
    expect(p?.location?.lng).toBe(51.406);
  });

  it("update-draft stores lat/lng", async () => {
    const id = await makePlan();
    await updateDraftPlan(
      id,
      { location: { venueName: null, addressBand: "تهران، مرکز", lat: 35.7, lng: 51.4 } },
      { userId: HOST },
    );
    const p = devGetPlan(id);
    expect(p?.location?.lat).toBe(35.7);
    expect(p?.location?.lng).toBe(51.4);
  });

  it("rejects out-of-range coordinates", async () => {
    await expect(
      createDraftPlan(
        {
          title: "پلن نادرست",
          deliveryMode: "onsite",
          location: { venueName: null, addressBand: null, lat: 91, lng: 51 },
        },
        { userId: HOST },
      ),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });
});

describe("cancel", () => {
  it("draft cannot be cancelled (state machine §1)", async () => {
    const id = await makePlan();
    await expect(cancelPlan(id, { userId: HOST })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("published can be cancelled", async () => {
    const id = await makePlan({ visibility: "private" });
    await publishPlan(id, { userId: HOST });
    await expect(cancelPlan(id, { userId: HOST })).resolves.toMatchObject({ id });
    expect(devGetPlan(id)?.status).toBe("cancelled");
  });
});

describe("SAFE-001 — report", () => {
  it("records a report with reason", async () => {
    const id = await makePlan();
    const { id: reportId } = await createReport(
      { planId: id, reason: "wrong_info", details: "زمان اشتباه است" },
      { userId: OTHER },
    );
    expect(reportId).toBeTruthy();
    const reports = devListReportsByPlan(id);
    expect(reports).toHaveLength(1);
    expect(reports[0]?.reason).toBe("wrong_info");
  });

  it("rejects an invalid reason", async () => {
    const id = await makePlan();
    await expect(
      createReport({ planId: id, reason: "made_up" }, { userId: OTHER }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });
});
