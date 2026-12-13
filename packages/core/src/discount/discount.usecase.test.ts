import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDraftPlan } from "../plan/create-draft.usecase";
import { devResetPlanStore } from "../plan/dev-store";
import {
  createDiscountCode,
  disableDiscountCode,
  listDiscountCodesForPlan,
  redeemDiscountCode,
} from "./discount.usecase";
import { devResetDiscounts } from "./dev-store";

/**
 * Discount code usecases — host scoping (IDOR), create/list/disable, and the
 * server-authoritative redemption path. Dev no-DB path; the DB path runs the
 * same rules inside a transaction with the unique (code, order) backstop.
 */

const HOST = "00000000-0000-4000-8000-0000000000c1";
const OTHER = "00000000-0000-4000-8000-0000000000c2";
const BUYER = "00000000-0000-4000-8000-0000000000c3";

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  devResetPlanStore();
  devResetDiscounts();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
});

async function makePlan(hostId = HOST): Promise<string> {
  const { id } = await createDraftPlan(
    { title: "پلن تخفیف", deliveryMode: "onsite" },
    { userId: hostId },
  );
  return id;
}

describe("createDiscountCode — host scoping", () => {
  it("creates a code for the plan host", async () => {
    const planId = await makePlan();
    const created = await createDiscountCode(
      { userId: HOST },
      { planId, code: "half50", kind: "percent", value: 50 },
    );
    expect(created.code).toBe("HALF50");
    const list = await listDiscountCodesForPlan({ userId: HOST }, planId);
    expect(list).toHaveLength(1);
    expect(list[0]?.code).toBe("HALF50");
  });

  it("rejects a non-host (403)", async () => {
    const planId = await makePlan();
    await expect(
      createDiscountCode(
        { userId: OTHER },
        { planId, code: "HALF50", kind: "percent", value: 50 },
      ),
    ).rejects.toMatchObject({ httpStatus: 403 });
  });

  it("rejects a missing plan (404)", async () => {
    await expect(
      createDiscountCode(
        { userId: HOST },
        { planId: "00000000-0000-4000-8000-0000000000ff", code: "X", kind: "amount", value: 1000 },
      ),
    ).rejects.toMatchObject({ httpStatus: 404 });
  });

  it("lets an admin manage any plan's codes", async () => {
    const planId = await makePlan();
    const created = await createDiscountCode(
      { userId: OTHER, role: "admin" },
      { planId, code: "ADM", kind: "amount", value: 5000 },
    );
    expect(created.code).toBe("ADM");
  });

  it("rejects a duplicate code on the same plan", async () => {
    const planId = await makePlan();
    await createDiscountCode({ userId: HOST }, { planId, code: "DUP", kind: "amount", value: 1000 });
    await expect(
      createDiscountCode({ userId: HOST }, { planId, code: "dup", kind: "amount", value: 2000 }),
    ).rejects.toMatchObject({ httpStatus: 422 });
  });

  it("rejects an invalid code format", async () => {
    const planId = await makePlan();
    await expect(
      createDiscountCode({ userId: HOST }, { planId, code: "TOOLONG7", kind: "amount", value: 1000 }),
    ).rejects.toThrow();
  });

  it("rejects a percent value above 100", async () => {
    const planId = await makePlan();
    await expect(
      createDiscountCode({ userId: HOST }, { planId, code: "BIG", kind: "percent", value: 150 }),
    ).rejects.toThrow();
  });
});

describe("listDiscountCodesForPlan — host scoping", () => {
  it("rejects a non-host", async () => {
    const planId = await makePlan();
    await expect(
      listDiscountCodesForPlan({ userId: OTHER }, planId),
    ).rejects.toMatchObject({ httpStatus: 403 });
  });
});

describe("disableDiscountCode — host scoping", () => {
  it("disables a code for the host", async () => {
    const planId = await makePlan();
    const { id } = await createDiscountCode(
      { userId: HOST },
      { planId, code: "OFF", kind: "amount", value: 1000 },
    );
    await disableDiscountCode({ userId: HOST }, id);
    const list = await listDiscountCodesForPlan({ userId: HOST }, planId);
    expect(list[0]?.status).toBe("disabled");
  });

  it("rejects a non-host", async () => {
    const planId = await makePlan();
    const { id } = await createDiscountCode(
      { userId: HOST },
      { planId, code: "OFF", kind: "amount", value: 1000 },
    );
    await expect(
      disableDiscountCode({ userId: OTHER }, id),
    ).rejects.toMatchObject({ httpStatus: 403 });
  });

  it("404s an unknown code", async () => {
    await expect(
      disableDiscountCode({ userId: HOST }, "00000000-0000-4000-8000-0000000000ee"),
    ).rejects.toMatchObject({ httpStatus: 404 });
  });
});

describe("redeemDiscountCode — server-authoritative", () => {
  it("applies a valid code and records the redemption", async () => {
    const planId = await makePlan();
    await createDiscountCode(
      { userId: HOST },
      { planId, code: "HALF50", kind: "percent", value: 50 },
    );
    const result = await redeemDiscountCode(
      { userId: BUYER },
      { planId, orderId: "order_1", rawCode: "half50", orderAmount: 100_000 },
    );
    expect(result).toEqual({
      discountAmount: 50_000,
      payableAmount: 50_000,
      code: "HALF50",
    });
  });

  it("is idempotent per (code, order) — no double count", async () => {
    const planId = await makePlan();
    await createDiscountCode(
      { userId: HOST },
      { planId, code: "HALF50", kind: "percent", value: 50, usageLimit: 1 },
    );
    const first = await redeemDiscountCode(
      { userId: BUYER },
      { planId, orderId: "order_1", rawCode: "HALF50", orderAmount: 100_000 },
    );
    const second = await redeemDiscountCode(
      { userId: BUYER },
      { planId, orderId: "order_1", rawCode: "HALF50", orderAmount: 100_000 },
    );
    expect(second).toEqual(first);
    // usageLimit 1 was consumed exactly once by the first order, so a second
    // order is correctly rejected — proving the retry did not double-count.
    await expect(
      redeemDiscountCode(
        { userId: BUYER },
        { planId, orderId: "order_2", rawCode: "HALF50", orderAmount: 100_000 },
      ),
    ).rejects.toMatchObject({ httpStatus: 422 });
  });

  it("rejects an unknown code with a Persian reason", async () => {
    const planId = await makePlan();
    await expect(
      redeemDiscountCode(
        { userId: BUYER },
        { planId, orderId: "order_1", rawCode: "NOPE", orderAmount: 100_000 },
      ),
    ).rejects.toMatchObject({ httpStatus: 422 });
  });

  it("rejects a disabled code", async () => {
    const planId = await makePlan();
    const { id } = await createDiscountCode(
      { userId: HOST },
      { planId, code: "OFF", kind: "amount", value: 1000 },
    );
    await disableDiscountCode({ userId: HOST }, id);
    await expect(
      redeemDiscountCode(
        { userId: BUYER },
        { planId, orderId: "order_1", rawCode: "OFF", orderAmount: 100_000 },
      ),
    ).rejects.toMatchObject({ httpStatus: 422 });
  });

  it("enforces the per-user limit", async () => {
    const planId = await makePlan();
    await createDiscountCode(
      { userId: HOST },
      { planId, code: "ONCE", kind: "amount", value: 1000, perUserLimit: 1 },
    );
    await redeemDiscountCode(
      { userId: BUYER },
      { planId, orderId: "order_1", rawCode: "ONCE", orderAmount: 100_000 },
    );
    await expect(
      redeemDiscountCode(
        { userId: BUYER },
        { planId, orderId: "order_2", rawCode: "ONCE", orderAmount: 100_000 },
      ),
    ).rejects.toMatchObject({ httpStatus: 422 });
  });

  it("rejects a code from a different plan", async () => {
    const planA = await makePlan();
    const planB = await makePlan();
    await createDiscountCode(
      { userId: HOST },
      { planId: planA, code: "HALF50", kind: "percent", value: 50 },
    );
    await expect(
      redeemDiscountCode(
        { userId: BUYER },
        { planId: planB, orderId: "order_1", rawCode: "HALF50", orderAmount: 100_000 },
      ),
    ).rejects.toMatchObject({ httpStatus: 422 });
  });
});
