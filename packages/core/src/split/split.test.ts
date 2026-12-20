import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDraftPlan } from "../plan/create-draft.usecase";
import { devResetPlanStore } from "../plan/dev-store";
import {
  computeBalances,
  decryptPaymentRef,
  encryptPaymentRef,
  isGatewayConfirmed,
  MANUAL_CONFIRMATION_LABEL,
  maskPaymentRef,
  toSplitBillView,
  validateSplitInput,
} from "./split.domain";
import {
  createSplitBill,
  deleteSplitBill,
  getMySplitBalance,
  listSplitBillsForPlan,
  updateSplitBill,
} from "./split.usecase";
import { devResetSplitStore } from "./dev-store";

/**
 * PR09 — split bills («دنگ‌ها»): shares sum exactly to the total, per-person
 * balances are correct, payment info is encrypted at rest and only masked in
 * views, and a manual host entry is never a gateway confirmation.
 */

const HOST = "00000000-0000-4000-8000-0000000000d1";
const OTHER = "00000000-0000-4000-8000-0000000000d2";
const ALICE = "00000000-0000-4000-8000-0000000000d3";
const BOB = "00000000-0000-4000-8000-0000000000d4";

const KEY = Buffer.alloc(32, 7).toString("base64");

beforeEach(() => {
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
  process.env.SPLIT_PAYMENT_ENC_KEY = KEY;
  devResetPlanStore();
  devResetSplitStore();
});

afterEach(() => {
  delete process.env.AUTH_DEV_MODE;
  delete process.env.SPLIT_PAYMENT_ENC_KEY;
});

async function makePlan(hostId = HOST): Promise<string> {
  const { id } = await createDraftPlan(
    { title: "پلن دنگ", deliveryMode: "onsite" },
    { userId: hostId },
  );
  return id;
}

describe("validateSplitInput — shares must sum exactly to the total", () => {
  it("accepts shares that sum to the total", () => {
    expect(
      validateSplitInput({
        payerId: ALICE,
        total: 1_000_000,
        shares: [
          { userId: ALICE, amount: 400_000 },
          { userId: BOB, amount: 600_000 },
        ],
      }),
    ).toEqual({ ok: true });
  });

  it("rejects shares that do not sum to the total", () => {
    const res = validateSplitInput({
      payerId: ALICE,
      total: 1_000_000,
      shares: [
        { userId: ALICE, amount: 400_000 },
        { userId: BOB, amount: 500_000 },
      ],
    });
    expect(res.ok).toBe(false);
  });

  it("rejects a non-integer or non-positive total", () => {
    expect(
      validateSplitInput({ payerId: ALICE, total: 0, shares: [{ userId: ALICE, amount: 0 }] }).ok,
    ).toBe(false);
    expect(
      validateSplitInput({ payerId: ALICE, total: 10.5, shares: [{ userId: ALICE, amount: 10.5 }] })
        .ok,
    ).toBe(false);
  });

  it("rejects a duplicate person in shares", () => {
    expect(
      validateSplitInput({
        payerId: ALICE,
        total: 100,
        shares: [
          { userId: ALICE, amount: 50 },
          { userId: ALICE, amount: 50 },
        ],
      }).ok,
    ).toBe(false);
  });

  it("rejects a payer who is not among the shareholders", () => {
    expect(
      validateSplitInput({
        payerId: BOB,
        total: 100,
        shares: [{ userId: ALICE, amount: 100 }],
      }).ok,
    ).toBe(false);
  });
});

describe("computeBalances — per-person balances are correct", () => {
  it("payer is owed the others' shares; balances sum to zero", () => {
    const balances = computeBalances(ALICE, 1_000_000, [
      { userId: ALICE, amount: 400_000 },
      { userId: BOB, amount: 600_000 },
    ]);
    expect(balances).toEqual([
      { userId: ALICE, paid: 1_000_000, owed: 400_000, balance: 600_000 },
      { userId: BOB, paid: 0, owed: 600_000, balance: -600_000 },
    ]);
    expect(balances.reduce((s, b) => s + b.balance, 0)).toBe(0);
  });

  it("a non-payer who paid nothing owes their full share", () => {
    const balances = computeBalances(BOB, 300_000, [
      { userId: ALICE, amount: 100_000 },
      { userId: BOB, amount: 200_000 },
    ]);
    expect(balances.find((b) => b.userId === BOB)).toEqual({
      userId: BOB,
      paid: 300_000,
      owed: 200_000,
      balance: 100_000,
    });
    expect(balances.find((b) => b.userId === ALICE)?.balance).toBe(-100_000);
  });
});

describe("payment info protection", () => {
  it("masks all but the last 4 characters", () => {
    expect(maskPaymentRef("6037-9911-2233-4455")).toBe("****4455");
    expect(maskPaymentRef("1234")).toBe("****");
    expect(maskPaymentRef("12")).toBe("****");
  });

  it("encrypts and decrypts with the configured key", () => {
    const enc = encryptPaymentRef("6037-9911-2233-4455");
    expect(enc).not.toBeNull();
    expect(enc).not.toContain("4455");
    expect(decryptPaymentRef(enc as string)).toBe("6037-9911-2233-4455");
  });

  it("fails closed when the key is missing", () => {
    delete process.env.SPLIT_PAYMENT_ENC_KEY;
    expect(encryptPaymentRef("6037-9911-2233-4455")).toBeNull();
  });

  it("fails closed when the key is malformed", () => {
    process.env.SPLIT_PAYMENT_ENC_KEY = Buffer.alloc(16, 1).toString("base64");
    expect(encryptPaymentRef("6037-9911-2233-4455")).toBeNull();
  });

  it("the view model exposes only the masked form, never the raw or ciphertext", () => {
    const raw = "6037-9911-2233-4455";
    const enc = encryptPaymentRef(raw) as string;
    const view = toSplitBillView({
      id: "b1",
      planId: "p1",
      hostId: HOST,
      payerId: ALICE,
      total: 100,
      shares: [{ userId: ALICE, amount: 100 }],
      paymentRefEnc: enc,
      paymentRefMasked: maskPaymentRef(raw),
      confirmation: "manual",
      note: null,
      createdAt: 1,
      updatedAt: 1,
    });
    const json = JSON.stringify(view);
    expect(json).not.toContain(raw);
    expect(json).not.toContain(enc);
    expect(view.paymentRefMasked).toBe("****4455");
  });
});

describe("manual entry is never a gateway confirmation", () => {
  it("labels a host-recorded bill honestly", () => {
    const view = toSplitBillView({
      id: "b1",
      planId: "p1",
      hostId: HOST,
      payerId: ALICE,
      total: 100,
      shares: [{ userId: ALICE, amount: 100 }],
      paymentRefEnc: null,
      paymentRefMasked: null,
      confirmation: "manual",
      note: null,
      createdAt: 1,
      updatedAt: 1,
    });
    expect(view.confirmation).toBe("manual");
    expect(view.confirmationLabel).toBe(MANUAL_CONFIRMATION_LABEL);
    expect(view.confirmationLabel).toContain("تأیید درگاه نیست");
    expect(isGatewayConfirmed({ confirmation: "manual" })).toBe(false);
  });
});

describe("split bill usecases — host scoping (IDOR)", () => {
  it("creates and lists a bill for the plan host", async () => {
    const planId = await makePlan();
    const bill = await createSplitBill(
      { userId: HOST },
      planId,
      {
        payerId: ALICE,
        total: 1_000_000,
        shares: [
          { userId: ALICE, amount: 400_000 },
          { userId: BOB, amount: 600_000 },
        ],
        paymentRef: "6037-9911-2233-4455",
      },
    );
    expect(bill.total).toBe(1_000_000);
    expect(bill.paymentRefMasked).toBe("****4455");
    expect(bill.confirmation).toBe("manual");
    expect(JSON.stringify(bill)).not.toContain("6037-9911-2233-4455");

    const list = await listSplitBillsForPlan({ userId: HOST }, planId);
    expect(list).toHaveLength(1);
    expect(list[0]?.id).toBe(bill.id);
  });

  it("rejects a non-host (403)", async () => {
    const planId = await makePlan();
    await expect(
      createSplitBill({ userId: OTHER }, planId, {
        payerId: ALICE,
        total: 100,
        shares: [{ userId: ALICE, amount: 100 }],
      }),
    ).rejects.toMatchObject({ httpStatus: 403 });
  });

  it("rejects a missing plan (404)", async () => {
    await expect(
      createSplitBill({ userId: HOST }, "00000000-0000-4000-8000-0000000000ff", {
        payerId: ALICE,
        total: 100,
        shares: [{ userId: ALICE, amount: 100 }],
      }),
    ).rejects.toMatchObject({ httpStatus: 404 });
  });

  it("lets an admin manage any plan's bills", async () => {
    const planId = await makePlan();
    const bill = await createSplitBill(
      { userId: OTHER, role: "admin" },
      planId,
      { payerId: ALICE, total: 100, shares: [{ userId: ALICE, amount: 100 }] },
    );
    expect(bill.id).toBeTruthy();
  });

  it("rejects an unbalanced bill at the usecase boundary", async () => {
    const planId = await makePlan();
    await expect(
      createSplitBill({ userId: HOST }, planId, {
        payerId: ALICE,
        total: 1_000_000,
        shares: [
          { userId: ALICE, amount: 400_000 },
          { userId: BOB, amount: 500_000 },
        ],
      }),
    ).rejects.toMatchObject({ httpStatus: 422 });
  });

  it("fails closed when the encryption key is missing (no plaintext stored)", async () => {
    delete process.env.SPLIT_PAYMENT_ENC_KEY;
    const planId = await makePlan();
    await expect(
      createSplitBill({ userId: HOST }, planId, {
        payerId: ALICE,
        total: 100,
        shares: [{ userId: ALICE, amount: 100 }],
        paymentRef: "6037-9911-2233-4455",
      }),
    ).rejects.toMatchObject({ httpStatus: 422 });
    const list = await listSplitBillsForPlan({ userId: HOST }, planId);
    expect(list).toHaveLength(0);
  });

  it("updates and deletes a bill (host-scoped)", async () => {
    const planId = await makePlan();
    const bill = await createSplitBill({ userId: HOST }, planId, {
      payerId: ALICE,
      total: 100,
      shares: [{ userId: ALICE, amount: 100 }],
    });
    const updated = await updateSplitBill({ userId: HOST }, bill.id, {
      payerId: BOB,
      total: 300,
      shares: [
        { userId: ALICE, amount: 100 },
        { userId: BOB, amount: 200 },
      ],
    });
    expect(updated.total).toBe(300);
    expect(updated.payerId).toBe(BOB);

    await expect(
      updateSplitBill({ userId: OTHER }, bill.id, {
        payerId: BOB,
        total: 300,
        shares: [{ userId: BOB, amount: 300 }],
      }),
    ).rejects.toMatchObject({ httpStatus: 403 });

    await deleteSplitBill({ userId: HOST }, bill.id);
    expect(await listSplitBillsForPlan({ userId: HOST }, planId)).toHaveLength(0);
  });
});

describe("participant view — own balance only", () => {
  it("a participant sees only their own share and balance", async () => {
    const planId = await makePlan();
    const bill = await createSplitBill({ userId: HOST }, planId, {
      payerId: ALICE,
      total: 1_000_000,
      shares: [
        { userId: ALICE, amount: 400_000 },
        { userId: BOB, amount: 600_000 },
      ],
      paymentRef: "6037-9911-2233-4455",
    });

    const mine = await getMySplitBalance({ userId: BOB }, bill.id);
    expect(mine.myShare).toBe(600_000);
    expect(mine.myBalance).toBe(-600_000);
    expect(mine.paymentRefMasked).toBe("****4455");
    expect(JSON.stringify(mine)).not.toContain("6037-9911-2233-4455");
    // Another member's share is not exposed in the participant view.
    expect(JSON.stringify(mine)).not.toContain("400000");
  });

  it("a stranger gets 403", async () => {
    const planId = await makePlan();
    const bill = await createSplitBill({ userId: HOST }, planId, {
      payerId: ALICE,
      total: 100,
      shares: [{ userId: ALICE, amount: 100 }],
    });
    await expect(getMySplitBalance({ userId: OTHER }, bill.id)).rejects.toMatchObject({
      httpStatus: 403,
    });
  });
});
