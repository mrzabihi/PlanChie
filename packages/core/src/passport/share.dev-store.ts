/**
 * In-memory Passport Share store for LOCAL DEVELOPMENT when no database is
 * available (PS07). Mirrors the `passport_share` table closely enough for the
 * share usecase: an un-guessable token whose SHA-256 is the only thing stored,
 * an explicit allowlist, a redacted card snapshot, and revocation.
 *
 * Only active when `isDevNoDbMode()` is true (non-production + AUTH_DEV_MODE=1).
 * Lives on `globalThis` so it survives hot reloads within one dev process.
 */
import { isDevNoDbMode } from "../dev-mode";

export interface DevPassportShare {
  id: string;
  userId: string;
  planId: string;
  tokenHash: string;
  allowlist: string[];
  card: Record<string, unknown>;
  revokedAt: string | null;
  expiresAt: string | null;
  createdAt: number;
}

interface ShareDevStore {
  shares: Map<string, DevPassportShare>;
}

const globalForShare = globalThis as unknown as {
  __planchieShareDevStore?: ShareDevStore;
};

function store(): ShareDevStore {
  if (!globalForShare.__planchieShareDevStore) {
    globalForShare.__planchieShareDevStore = { shares: new Map() };
  }
  return globalForShare.__planchieShareDevStore;
}

function devId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function isShareDevMode(): boolean {
  return isDevNoDbMode();
}

export function devInsertShare(input: {
  userId: string;
  planId: string;
  tokenHash: string;
  allowlist: string[];
  card: Record<string, unknown>;
  expiresAt?: string | null;
  now: number;
}): DevPassportShare {
  const row: DevPassportShare = {
    id: devId("share"),
    userId: input.userId,
    planId: input.planId,
    tokenHash: input.tokenHash,
    allowlist: input.allowlist,
    card: input.card,
    revokedAt: null,
    expiresAt: input.expiresAt ?? null,
    createdAt: input.now,
  };
  store().shares.set(row.id, row);
  return row;
}

export function devFindShareByTokenHash(tokenHash: string): DevPassportShare | null {
  for (const s of store().shares.values()) {
    if (s.tokenHash === tokenHash) return s;
  }
  return null;
}

export function devFindShareById(id: string): DevPassportShare | null {
  return store().shares.get(id) ?? null;
}

export function devListSharesForUser(userId: string): DevPassportShare[] {
  return [...store().shares.values()]
    .filter((s) => s.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function devRevokeShare(id: string, now: number): DevPassportShare | null {
  const row = store().shares.get(id);
  if (!row) return null;
  if (!row.revokedAt) row.revokedAt = new Date(now).toISOString();
  return row;
}

/** Test isolation: clear the in-memory share store between cases. */
export function devResetShareStore(): void {
  store().shares.clear();
}
