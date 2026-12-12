import { isDevNoDbMode } from "../dev-mode";
import { Errors } from "@planchie/shared";
import { Invite } from "./invite.entity";
import {
  devCancelInvite,
  devCreateGrant,
  devCreateInvite,
  devListAllGrants,
  devListAllInvites,
  devRevokeAllGrantsForInvite,
  devGetInvite,
} from "./dev-store";

/**
 * Invitation ADMIN readmodel + admin actions (J2 oversight).
 *
 * Member paths are scoped (shell never leaks, authorized read re-checks the
 * grant every time). This is the privilege boundary that enumerates the whole
 * invite + grant ledger for the platform admin — role-gating lives in the web
 * layer. `adminCancelInvite` intentionally bypasses the `createdBy` ownership
 * check that the member-facing `cancelInvite` enforces (an admin may take down
 * any invite, but only the API route that already verified `role === "admin"`
 * may call it).
 */

export interface InviteAdminRow {
  id: string;
  planId: string;
  title: string;
  status: "active" | "cancelled";
  locked: boolean;
  maxUses: number | null;
  usesCount: number;
  activeGrants: number;
  createdBy: string;
  createdAt: number;
  expiresAt: number | null;
}

export interface InviteAdminSnapshot {
  asOf: string;
  totalInvites: number;
  activeInvites: number;
  rows: InviteAdminRow[];
}

/** Grant ledger facts an admin may see (tokens are hashes only — never the raw value). */
export interface GrantAdminRow {
  inviteId: string;
  revoked: boolean;
  expired: boolean;
  createdAt: number;
}

export interface GrantAdminSnapshot {
  asOf: string;
  totalGrants: number;
  activeGrants: number;
  rows: GrantAdminRow[];
}

export function listInvitesForAdmin(now: Date = new Date()): InviteAdminSnapshot {
  if (!isDevNoDbMode()) {
    return { asOf: now.toISOString(), totalInvites: 0, activeInvites: 0, rows: [] };
  }

  const invites = devListAllInvites();
  const grants = devListAllGrants();
  const nowMs = now.getTime();

  const rows: InviteAdminRow[] = invites.map((i) => {
    const entity = Invite.fromPersistence({ ...i });
    const activeGrants = grants.filter(
      (g) => g.inviteId === i.id && g.revokedAt === null && g.expiresAt > nowMs,
    ).length;
    return {
      id: i.id,
      planId: i.planId,
      title: i.title,
      status: i.status,
      locked: entity.isLocked(),
      maxUses: i.maxUses,
      usesCount: i.usesCount,
      activeGrants,
      createdBy: i.createdBy,
      createdAt: i.createdAt,
      expiresAt: i.expiresAt,
    };
  });

  rows.sort((a, b) => b.createdAt - a.createdAt);

  return {
    asOf: now.toISOString(),
    totalInvites: rows.length,
    activeInvites: rows.filter((r) => r.status === "active").length,
    rows,
  };
}

export function listGrantsForAdmin(now: Date = new Date()): GrantAdminSnapshot {
  if (!isDevNoDbMode()) {
    return { asOf: now.toISOString(), totalGrants: 0, activeGrants: 0, rows: [] };
  }

  const nowMs = now.getTime();
  const rows: GrantAdminRow[] = devListAllGrants().map((g) => ({
    inviteId: g.inviteId,
    revoked: g.revokedAt !== null,
    expired: g.expiresAt <= nowMs,
    createdAt: g.createdAt,
  }));

  return {
    asOf: now.toISOString(),
    totalGrants: rows.length,
    activeGrants: rows.filter((r) => !r.revoked && !r.expired).length,
    rows,
  };
}

/**
 * Admin cancel: invalidates the invite AND every active grant for it.
 * Bypasses the `createdBy` ownership check (admin-only — caller must gate).
 */
export async function adminCancelInvite(id: string): Promise<void> {
  const invite = devGetInvite(id);
  if (!invite) throw Errors.invitationInvalid();

  if (isDevNoDbMode()) {
    devCancelInvite(id);
    devRevokeAllGrantsForInvite(id);
    return;
  }

  // Real DB path is wired in the DB phase (CI); refuse honestly rather than
  // silently succeeding on an invite we cannot touch.
  throw Errors.internal();
}

/**
 * Dev-only demo seed so the admin panel shows a reviewable invite before any
 * member creates one. Idempotent by a fixed demo id; clearly a sample (the UI
 * badges the whole dev environment «نمونه/توسعه»). The "password" is hashed
 * via the real hasher by the caller — here we use a known demo hash only.
 */
export function seedInviteDemo(passwordHash: string | null = "demo-not-a-real-hash"): void {
  if (!isDevNoDbMode()) return;
  const id = "demo-invite-seed";
  if (devGetInvite(id)) return;

  devCreateInvite({
    id,
    planId: "sample-plan-seven-routes",
    title: "هفت صبح، هفت مسیر",
    teaser: "یه دعوت منتظرته",
    passwordHash,
    coverUrl: null,
    startAt: Date.now() + 2 * 86_400_000,
    endAt: null,
    locationSummary: "تهران",
    expiresAt: Date.now() + 30 * 86_400_000,
    maxUses: 20,
    createdBy: "admin-demo",
  });
  // A single consumed grant so "active grants" and "uses" read non-trivially.
  devCreateGrant({ grantTokenHash: "demo-grant-hash-0000000000000000000000000000", inviteId: id, expiresAt: Date.now() + 7 * 86_400_000 });
}
