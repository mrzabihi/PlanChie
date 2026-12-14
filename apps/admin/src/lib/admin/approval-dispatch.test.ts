import { describe, expect, it } from "vitest";
import { dispatchAction } from "./approval-dispatch";

/**
 * Phase 4 — security regression: the maker-checker dispatcher must NEVER report
 * a fake success for an action whose real effect is not wired. A financial or
 * privilege operation that did nothing must fail closed (NOT_IMPLEMENTED), not
 * return `applied: true`.
 */

const ctx = { adminId: "admin-1", approvalId: "appr-1" };

describe("approval dispatcher — fail closed on unwired actions", () => {
  for (const action of [
    "order.refund",
    "finance.refund",
    "finance.settle",
    "account.role.assign",
    "flag.write",
  ]) {
    it(`refuses '${action}' with NOT_IMPLEMENTED (no fake success)`, async () => {
      await expect(dispatchAction(action, { any: "payload" }, ctx)).rejects.toMatchObject({
        code: "NOT_IMPLEMENTED",
        httpStatus: 501,
      });
    });
  }

  it("refuses an unknown action with VALIDATION_FAILED", async () => {
    await expect(dispatchAction("totally.unknown", {}, ctx)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
    });
  });

  it("rejects user.suspend with a missing userId (validation, not a silent pass)", async () => {
    await expect(dispatchAction("user.suspend", {}, ctx)).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
    });
  });

  it("refuses when the recorded permission does not match the action (smuggling)", async () => {
    // A maker records a benign permission but a different action; the checker
    // holds only the benign permission. The dispatcher must reject the mismatch.
    await expect(
      dispatchAction("finance.settle", {}, { ...ctx, permission: "admin.user.suspend" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN", httpStatus: 403 });
  });

  it("accepts when the recorded permission matches the action's requirement", async () => {
    // finance.settle is still NOT_IMPLEMENTED, but the permission binding passes
    // first — so the failure is NOT_IMPLEMENTED, not FORBIDDEN.
    await expect(
      dispatchAction("finance.settle", {}, { ...ctx, permission: "admin.finance.settle" }),
    ).rejects.toMatchObject({ code: "NOT_IMPLEMENTED" });
  });
});
