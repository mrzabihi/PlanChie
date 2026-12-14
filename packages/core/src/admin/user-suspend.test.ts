import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { listAdminActions } from "./audit.usecase";
import { suspendUser } from "./user-suspend.usecase";
import { devResetAdminStore } from "./dev-store";
import { devCreateUser, devGetUser, devResetUserStore } from "../auth/dev-store";

/**
 * Admin user suspend / reactivate — Phase 2, P2.2.
 *
 * Suspension is a sensitive state change: it must require a reason, be
 * idempotent, refuse deleted users, and leave an audit trail (security event +
 * append-only action log with before/after).
 */

const SECRET_KEYS = ["NODE_ENV", "AUTH_DEV_MODE"] as const;
let saved: Record<string, string | undefined> = {};

beforeEach(() => {
  saved = Object.fromEntries(SECRET_KEYS.map((k) => [k, process.env[k]]));
  devResetAdminStore();
  devResetUserStore();
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  for (const k of SECRET_KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

function seedUser(status: "active" | "suspended" | "deleted" = "active"): string {
  const u = devCreateUser({ identifierHash: `hash-${Math.random()}`, isEmail: false });
  if (status !== "active") {
    // devCreateUser always starts active; force the requested state directly.
    const stored = devGetUser(u.id);
    if (stored) stored.status = status;
  }
  return u.id;
}

describe("suspendUser", () => {
  it("suspends an active user and records before/after", async () => {
    const u1 = seedUser();
    const res = await suspendUser({
      adminId: "admin-1",
      userId: u1,
      action: "suspend",
      reason: "نقض قوانین",
    });
    expect(res).toMatchObject({ ok: true, before: "active", after: "suspended" });
    expect(devGetUser(u1)?.status).toBe("suspended");

    const rows = await listAdminActions({ entityType: "user", entityId: u1 });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: "user.suspend",
      adminId: "admin-1",
      before: { status: "active" },
      after: { status: "suspended" },
      reason: "نقض قوانین",
    });
  });

  it("reactivates a suspended user", async () => {
    const u2 = seedUser("suspended");
    const res = await suspendUser({
      adminId: "admin-1",
      userId: u2,
      action: "reactivate",
      reason: "رفع مشکل",
    });
    expect(res).toMatchObject({ ok: true, before: "suspended", after: "active" });
    expect(devGetUser(u2)?.status).toBe("active");
  });

  it("is idempotent when already in the target state", async () => {
    const u3 = seedUser("suspended");
    const res = await suspendUser({
      adminId: "admin-1",
      userId: u3,
      action: "suspend",
      reason: "تکرار",
    });
    expect(res).toMatchObject({ ok: true, before: "suspended", after: "suspended" });
    // No audit row for a no-op.
    const rows = await listAdminActions({ entityType: "user", entityId: u3 });
    expect(rows).toHaveLength(0);
  });

  it("requires a reason", async () => {
    const u4 = seedUser();
    const res = await suspendUser({ adminId: "a", userId: u4, action: "suspend", reason: "  " });
    expect(res).toMatchObject({ ok: false, code: "reason_required" });
    expect(devGetUser(u4)?.status).toBe("active");
  });

  it("refuses a deleted user", async () => {
    const u5 = seedUser("deleted");
    const res = await suspendUser({ adminId: "a", userId: u5, action: "suspend", reason: "x y z" });
    expect(res).toMatchObject({ ok: false, code: "invalid_state" });
  });

  it("returns not_found for an unknown user", async () => {
    const res = await suspendUser({ adminId: "a", userId: "nope", action: "suspend", reason: "x y z" });
    expect(res).toMatchObject({ ok: false, code: "not_found" });
  });

  it("links the approval id into the audit row", async () => {
    const u6 = seedUser();
    await suspendUser({
      adminId: "admin-1",
      userId: u6,
      action: "suspend",
      reason: "تأییدشده",
      approvalId: "appr-9",
    });
    const rows = await listAdminActions({ entityType: "user", entityId: u6 });
    expect(rows[0]!.approvalId).toBe("appr-9");
  });
});
