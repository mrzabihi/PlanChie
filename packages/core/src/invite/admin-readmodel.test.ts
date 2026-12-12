/**
 * Invitation admin readmodel tests — the privilege boundary that enumerates the
 * invite + grant ledger, plus the admin-only cancel that bypasses ownership.
 */
import { describe, expect, it, beforeEach } from "vitest";
import {
  listInvitesForAdmin,
  listGrantsForAdmin,
  seedInviteDemo,
  adminCancelInvite,
} from "./admin-readmodel";
import { devResetInviteStore } from "./dev-store";

describe("invite admin-readmodel", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "test";
    process.env.AUTH_DEV_MODE = "1";
    devResetInviteStore();
  });

  it("returns an empty ledger when no invite exists", () => {
    const snap = listInvitesForAdmin();
    expect(snap.totalInvites).toBe(0);
    expect(snap.activeInvites).toBe(0);
    expect(snap.rows).toEqual([]);
  });

  it("seeds a reviewable invite idempotently", () => {
    seedInviteDemo();
    const first = listInvitesForAdmin();
    expect(first.totalInvites).toBe(1);

    seedInviteDemo();
    expect(listInvitesForAdmin().totalInvites).toBe(1);
  });

  it("admin cancel invalidates the invite AND its active grants", async () => {
    seedInviteDemo();
    const before = listGrantsForAdmin();
    expect(before.activeGrants).toBeGreaterThan(0);

    await adminCancelInvite("demo-invite-seed");

    const invites = listInvitesForAdmin();
    expect(invites.rows[0]?.status).toBe("cancelled");
    expect(invites.activeInvites).toBe(0);

    const grants = listGrantsForAdmin();
    expect(grants.activeGrants).toBe(0);
  });

  it("admin cancel of a missing invite throws invitation-invalid", async () => {
    await expect(adminCancelInvite("does-not-exist")).rejects.toMatchObject({
      code: "INVITATION_INVALID",
    });
  });
});
