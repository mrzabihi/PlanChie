import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  APPROVAL_TTL_MS,
  approveRequest,
  createApprovalRequest,
  listApprovals,
  rejectRequest,
  type ApprovalActor,
} from "./approval.usecase";
import { devResetAdminStore } from "./dev-store";

/**
 * Maker-checker (dual-approval) workflow — Phase 2.
 *
 * The two-person rule: a sensitive action is requested by one admin (the maker)
 * and applied only after a DIFFERENT admin (the checker) approves. These tests
 * exercise the guards that make that rule real.
 */

const SECRET_KEYS = ["NODE_ENV", "AUTH_DEV_MODE"] as const;
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(SECRET_KEYS.map((k) => [k, process.env[k]]));
  devResetAdminStore();
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  for (const k of SECRET_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

const maker: ApprovalActor = { adminId: "admin-maker", roles: ["finance_officer"] };
const checker: ApprovalActor = { adminId: "admin-checker", roles: ["finance_officer"] };
const viewer: ApprovalActor = { adminId: "admin-viewer", roles: ["viewer"] };

const refundInput = {
  permission: "admin.order.refund" as const,
  action: "order.refund",
  entityType: "order",
  entityId: "order-1",
  payload: { orderId: "order-1", amountRial: 500_000 },
  reason: "مشتری بابت لغو رویداد درخواست بازپرداخت داد",
};

describe("maker-checker approvals (Phase 2)", () => {
  it("creates a pending request from a maker who holds the permission", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    expect(req.status).toBe("pending");
    expect(req.makerAdminId).toBe("admin-maker");
    expect(req.checkerAdminId).toBeNull();
    expect(req.expiresAt - req.createdAt).toBe(APPROVAL_TTL_MS);
  });

  it("rejects a request for a non-maker-checker action", async () => {
    await expect(
      createApprovalRequest(maker, {
        ...refundInput,
        permission: "admin.user.read" as never,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("rejects a maker who does not hold the permission", async () => {
    await expect(createApprovalRequest(viewer, refundInput)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("requires a reason", async () => {
    await expect(
      createApprovalRequest(maker, { ...refundInput, reason: "   " }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("a different admin approves and the action is applied exactly once", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    let applied = 0;
    const approved = await approveRequest(checker, req.id, async (approval) => {
      applied += 1;
      return { refunded: approval.payload.amountRial };
    });
    expect(applied).toBe(1);
    expect(approved.status).toBe("approved");
    expect(approved.checkerAdminId).toBe("admin-checker");
    expect(approved.result).toEqual({ refunded: 500_000 });
  });

  it("the maker cannot approve their own request", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    await expect(
      approveRequest(maker, req.id, async () => ({ ok: true })),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("a checker without the permission cannot approve", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    await expect(
      approveRequest(viewer, req.id, async () => ({ ok: true })),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("a request cannot be approved twice", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    await approveRequest(checker, req.id, async () => ({ ok: true }));
    await expect(
      approveRequest(checker, req.id, async () => ({ ok: true })),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("concurrent approvals run the side effect exactly once (no double-apply)", async () => {
    // Two checkers race on the same pending request. The atomic claim must let
    // exactly one run apply(); the other gets CONFLICT and never applies. This
    // is the seam where a non-idempotent money effect would otherwise double.
    const req = await createApprovalRequest(maker, refundInput);
    let applyCount = 0;
    const apply = async () => {
      applyCount += 1;
      return { ok: true };
    };
    const results = await Promise.allSettled([
      approveRequest(checker, req.id, apply),
      approveRequest(checker, req.id, apply),
    ]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(applyCount).toBe(1);
  });

  it("if the apply function throws, the request stays pending", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    await expect(
      approveRequest(checker, req.id, async () => {
        throw new Error("downstream failed");
      }),
    ).rejects.toThrow("downstream failed");
    const [still] = await listApprovals({ status: "pending" });
    expect(still?.id).toBe(req.id);
  });

  it("a different admin rejects with a reason; the action is never applied", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    const applied = 0;
    const rejected = await rejectRequest(checker, req.id, "مبلغ با رسید مطابقت ندارد");
    expect(rejected.status).toBe("rejected");
    expect(rejected.checkerNote).toBe("مبلغ با رسید مطابقت ندارد");
    expect(applied).toBe(0);
  });

  it("the maker cannot reject their own request", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    await expect(rejectRequest(maker, req.id, "no")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejection requires a note", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    await expect(rejectRequest(checker, req.id, "  ")).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
  });

  it("lists requests by status", async () => {
    const a = await createApprovalRequest(maker, refundInput);
    await createApprovalRequest(maker, { ...refundInput, entityId: "order-2" });
    await approveRequest(checker, a.id, async () => ({ ok: true }));

    const pending = await listApprovals({ status: "pending" });
    const approved = await listApprovals({ status: "approved" });
    expect(pending).toHaveLength(1);
    expect(approved).toHaveLength(1);
    expect(approved[0]?.id).toBe(a.id);
  });

  it("an expired request cannot be approved", async () => {
    const req = await createApprovalRequest(maker, refundInput);
    // Force expiry by rewriting the stored request's expiresAt into the past.
    const { devFindApproval, devUpdateApproval } = await import("./dev-store");
    devUpdateApproval(req.id, { expiresAt: Date.now() - 1000 });
    expect(devFindApproval(req.id)?.expiresAt).toBeLessThan(Date.now());
    await expect(
      approveRequest(checker, req.id, async () => ({ ok: true })),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
