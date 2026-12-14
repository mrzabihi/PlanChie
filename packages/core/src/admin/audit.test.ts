import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { listAdminActions, recordAdminAction } from "./audit.usecase";
import { approveRequest, createApprovalRequest, rejectRequest } from "./approval.usecase";
import { devResetAdminStore } from "./dev-store";

/**
 * Append-only admin action audit log — Phase 2, P2.3.
 *
 * Every state-changing admin action must leave an immutable trail. These tests
 * prove the log records who/what/when/entity/before-after, that it is
 * append-only (no update/delete API), and that approval decisions land in it.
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

describe("recordAdminAction", () => {
  it("records a row with who/what/entity/before-after", async () => {
    const id = await recordAdminAction({
      adminId: "admin-1",
      action: "plan.review.approve",
      entityType: "plan",
      entityId: "plan-9",
      before: { reviewStatus: "pending" },
      after: { reviewStatus: "approved" },
      reason: "کیفیت تأیید شد",
    });
    expect(id).toBeTruthy();

    const rows = await listAdminActions({ entityType: "plan", entityId: "plan-9" });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      adminId: "admin-1",
      action: "plan.review.approve",
      entityType: "plan",
      entityId: "plan-9",
      before: { reviewStatus: "pending" },
      after: { reviewStatus: "approved" },
      reason: "کیفیت تأیید شد",
    });
  });

  it("returns rows newest-first", async () => {
    await recordAdminAction({ adminId: "a", action: "x", entityType: "plan", entityId: "p" });
    await new Promise((r) => setTimeout(r, 2));
    await recordAdminAction({ adminId: "a", action: "y", entityType: "plan", entityId: "p" });
    const rows = await listAdminActions({ entityType: "plan", entityId: "p" });
    expect(rows[0]!.action).toBe("y");
    expect(rows[1]!.action).toBe("x");
  });

  it("filters by adminId and action", async () => {
    await recordAdminAction({ adminId: "a1", action: "user.suspend", entityType: "user", entityId: "u1" });
    await recordAdminAction({ adminId: "a2", action: "user.suspend", entityType: "user", entityId: "u2" });
    const byAdmin = await listAdminActions({ adminId: "a1" });
    expect(byAdmin).toHaveLength(1);
    expect(byAdmin[0]!.entityId).toBe("u1");
  });

  it("exposes no update or delete path (append-only)", async () => {
    // The module surface is the guarantee: only record + list are exported.
    const mod = await import("./audit.usecase");
    const names = Object.keys(mod);
    expect(names).toContain("recordAdminAction");
    expect(names).toContain("listAdminActions");
    expect(names.some((n) => /update|delete|remove|edit/i.test(n))).toBe(false);
  });
});

describe("approval decisions land in the audit trail", () => {
  const maker = { adminId: "maker-1", roles: ["super_admin"] as const };
  const checker = { adminId: "checker-1", roles: ["super_admin"] as const };

  it("records an approval.approve row with the applied result", async () => {
    const req = await createApprovalRequest(maker, {
      permission: "admin.finance.settle",
      action: "finance.settle",
      entityType: "settlement",
      entityId: "s-1",
      payload: { amountRial: 5000 },
      reason: "تسویه ماهانه",
    });
    await approveRequest(checker, req.id, async () => ({ settled: true }));

    const rows = await listAdminActions({ entityType: "settlement", entityId: "s-1" });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.action).toBe("approval.approve:finance.settle");
    expect(rows[0]!.adminId).toBe("checker-1");
    expect(rows[0]!.after).toMatchObject({ status: "approved", result: { settled: true } });
    expect(rows[0]!.approvalId).toBe(req.id);
  });

  it("records an approval.reject row with the note", async () => {
    const req = await createApprovalRequest(maker, {
      permission: "admin.finance.settle",
      action: "finance.settle",
      entityType: "settlement",
      entityId: "s-2",
      payload: { amountRial: 9000 },
      reason: "تسویه",
    });
    await rejectRequest(checker, req.id, "مبلغ اشتباه است");

    const rows = await listAdminActions({ entityType: "settlement", entityId: "s-2" });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.action).toBe("approval.reject:finance.settle");
    expect(rows[0]!.reason).toBe("مبلغ اشتباه است");
    expect(rows[0]!.after).toMatchObject({ status: "rejected" });
  });
});
