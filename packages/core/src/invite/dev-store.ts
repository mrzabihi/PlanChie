import { isDevNoDbMode } from "../dev-mode";

/**
 * In-memory Invite store for LOCAL DEVELOPMENT when no database is available.
 *
 * Mirrors the auth/plan dev-stores: active only when `isDevNoDbMode()` is true
 * (non-production + `AUTH_DEV_MODE=1`); production always uses the real DB.
 *
 * It holds only hashes and opaque ids — never a raw password or grant token.
 * The password hash and the SHA-256 of the grant token are what persist; the
 * raw values are returned once to the caller (to hand to the client / cookie)
 * and never written back to the store or logs.
 *
 * Lives on `globalThis` so it survives Next.js hot reloads within a dev
 * process and is discarded on exit.
 */

export interface DevInvite {
  id: string;
  planId: string;
  title: string;
  teaser: string;
  passwordHash: string | null;
  coverUrl: string | null;
  startAt: number | null;
  endAt: number | null;
  locationSummary: string | null;
  status: "active" | "cancelled";
  expiresAt: number | null;
  maxUses: number | null;
  usesCount: number;
  createdBy: string;
  createdAt: number;
}

export interface DevInviteGrant {
  grantTokenHash: string;
  inviteId: string;
  expiresAt: number;
  revokedAt: number | null;
  createdAt: number;
}

interface DevInviteStore {
  invites: Map<string, DevInvite>; // keyed by id (the un-guessable public token)
  grants: Map<string, DevInviteGrant>; // keyed by grantTokenHash
}

const globalForDevInvites = globalThis as unknown as {
  __planchieDevInviteStore?: DevInviteStore;
};

function store(): DevInviteStore {
  if (!globalForDevInvites.__planchieDevInviteStore) {
    globalForDevInvites.__planchieDevInviteStore = {
      invites: new Map(),
      grants: new Map(),
    };
  }
  return globalForDevInvites.__planchieDevInviteStore;
}

/** True only in an explicit, non-production dev session. */
export function isDevInviteMode(): boolean {
  return isDevNoDbMode();
}

export function devCreateInvite(
  input: Omit<DevInvite, "status" | "usesCount" | "createdAt">,
): DevInvite {
  const invite: DevInvite = {
    ...input,
    status: "active",
    usesCount: 0,
    createdAt: Date.now(),
  };
  store().invites.set(invite.id, invite);
  return invite;
}

export function devGetInvite(id: string): DevInvite | null {
  return store().invites.get(id) ?? null;
}

/** Admin-only enumerator — the whole invite ledger (dev/no-DB mode). */
export function devListAllInvites(): DevInvite[] {
  return [...store().invites.values()];
}

/** Admin-only enumerator — the whole grant ledger (dev/no-DB mode). */
export function devListAllGrants(): DevInviteGrant[] {
  return [...store().grants.values()];
}

/**
 * Atomically consume one use, enforcing maxUses. Returns false when the invite
 * is already exhausted (usesCount reached maxUses) or not found — mirrors the
 * DB conditional UPDATE + invariant (`uses_count <= max_uses`).
 */
export function devConsumeInviteUse(id: string): boolean {
  const invite = store().invites.get(id);
  if (!invite) return false;
  if (invite.status === "cancelled") return false;
  if (invite.maxUses !== null && invite.usesCount >= invite.maxUses) return false;
  invite.usesCount += 1;
  return true;
}

export function devCancelInvite(id: string): void {
  const invite = store().invites.get(id);
  if (invite) invite.status = "cancelled";
}

// ── Access grants ─────────────────────────────────────────────────────────

export function devCreateGrant(input: {
  grantTokenHash: string;
  inviteId: string;
  expiresAt: number;
}): DevInviteGrant {
  const grant: DevInviteGrant = {
    grantTokenHash: input.grantTokenHash,
    inviteId: input.inviteId,
    expiresAt: input.expiresAt,
    revokedAt: null,
    createdAt: Date.now(),
  };
  store().grants.set(grant.grantTokenHash, grant);
  return grant;
}

export function devFindGrant(grantTokenHash: string): DevInviteGrant | null {
  const g = store().grants.get(grantTokenHash);
  if (!g) return null;
  if (g.revokedAt !== null) return null;
  if (g.expiresAt <= Date.now()) return null;
  return g;
}

export function devRevokeGrant(grantTokenHash: string): void {
  const g = store().grants.get(grantTokenHash);
  if (g) g.revokedAt = Date.now();
}

/** Invalidate every grant for an invite (password change / cancel / expiry). */
export function devRevokeAllGrantsForInvite(inviteId: string): void {
  for (const g of store().grants.values()) {
    if (g.inviteId === inviteId && g.revokedAt === null) g.revokedAt = Date.now();
  }
}

/** Test/dev only: reset the in-memory store between test cases. */
export function devResetInviteStore(): void {
  store().invites.clear();
  store().grants.clear();
}
