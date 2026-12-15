/**
 * Passport admin readmodel tests — the ONE privilege boundary that crosses the
 * owner-scoped stamp ledger. It must enumerate the whole ledger, stay
 * idempotent, and never fabricate a stamp.
 */
import { describe, expect, it, beforeEach } from "vitest";
import { listPassportStampsForAdmin, seedPassportDemo } from "./admin-readmodel";
import { devResetPassportStore } from "./dev-store";

describe("passport admin-readmodel", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetPassportStore();
  });

  it("returns an empty ledger when no stamp has been earned", async () => {
    const snap = await listPassportStampsForAdmin();
    expect(snap.totalStamps).toBe(0);
    expect(snap.distinctUsers).toBe(0);
    expect(snap.rows).toEqual([]);
  });

  it("seeds sample stamps idempotently (re-seed never duplicates)", async () => {
    seedPassportDemo();
    const first = await listPassportStampsForAdmin();
    expect(first.totalStamps).toBeGreaterThan(0);

    seedPassportDemo();
    const second = await listPassportStampsForAdmin();
    expect(second.totalStamps).toBe(first.totalStamps);
    expect(second.rows).toHaveLength(first.rows.length);
  });

  it("reads the WHOLE ledger — more than one distinct user", async () => {
    seedPassportDemo();
    const snap = await listPassportStampsForAdmin();
    expect(snap.distinctUsers).toBeGreaterThan(1);
    // Admin rows carry the full fact set (user, plan, world, timestamp).
    expect(snap.rows.every((r) => r.userId && r.planId && r.earnedAt)).toBe(true);
  });
});
