import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDraftPlan, getPlan, updateDraftPlan } from "./index";
import { devGetPlan } from "./dev-store";

/**
 * Phase 1 remainder (redesign epic §3): pricing in integer Rial + wizard
 * step persistence. Dev no-DB path — the same validation the DB path runs.
 */

const HOST = "00000000-0000-4000-8000-0000000000aa";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

async function makePlan(overrides: Record<string, unknown> = {}) {
  const { id } = await createDraftPlan(
    { title: "پلن قیمت", deliveryMode: "onsite", ...overrides },
    { userId: HOST },
  );
  return id;
}

describe("pricing — integer Rial", () => {
  it("stores a paid plan's amount and currency", async () => {
    const id = await makePlan({ priceModel: "paid", capacity: 10, amount: 1_500_000 });
    const p = devGetPlan(id);
    expect(p?.amount).toBe(1_500_000);
    expect(p?.currency).toBe("IRR");
  });

  it("free plans carry no amount", async () => {
    const id = await makePlan({ priceModel: "free" });
    expect(devGetPlan(id)?.amount).toBeNull();
  });

  it("rejects a negative amount", async () => {
    await expect(
      makePlan({ priceModel: "paid", capacity: 10, amount: -1 }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("rejects a fractional amount (Rial is an integer unit)", async () => {
    await expect(
      makePlan({ priceModel: "paid", capacity: 10, amount: 1500.5 }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("update-draft sets and then clears the amount", async () => {
    const id = await makePlan({ priceModel: "paid", capacity: 10 });
    await updateDraftPlan(id, { amount: 2_000_000 }, { userId: HOST });
    expect(devGetPlan(id)?.amount).toBe(2_000_000);

    await updateDraftPlan(id, { amount: null }, { userId: HOST });
    expect(devGetPlan(id)?.amount).toBeNull();
  });

  it("getPlan surfaces the amount + currency", async () => {
    const id = await makePlan({ priceModel: "paid", capacity: 10, amount: 900_000 });
    const detail = await getPlan(id);
    expect(detail?.amount).toBe(900_000);
    expect(detail?.currency).toBe("IRR");
  });
});

describe("wizard step persistence", () => {
  it("create-draft stores the reached step", async () => {
    const id = await makePlan({ draftStep: 3 });
    expect(devGetPlan(id)?.draftStep).toBe(3);
  });

  it("update-draft advances the step", async () => {
    const id = await makePlan({ draftStep: 1 });
    await updateDraftPlan(id, { draftStep: 4 }, { userId: HOST });
    expect(devGetPlan(id)?.draftStep).toBe(4);
  });

  it("rejects an out-of-range step", async () => {
    await expect(makePlan({ draftStep: 5 })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    await expect(makePlan({ draftStep: -1 })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });

  it("getPlan surfaces the step for resume", async () => {
    const id = await makePlan({ draftStep: 2 });
    const detail = await getPlan(id);
    expect(detail?.draftStep).toBe(2);
  });
});
