import { randomUUID } from "node:crypto";
import { isDevAuthMode } from "../auth/dev-store";
import type { AdminRole, PermissionOverride } from "./permissions";

/**
 * In-memory store for the Admin Control Center in LOCAL DEVELOPMENT only.
 *
 * Reuses the SAME gate as the public auth dev store (`AUTH_DEV_MODE`), so the
 * whole no-DB mode stays on one switch. Like `auth/dev-store.ts`, it is never
 * reachable in a production build, and it stores nothing sensitive on disk —
 * the admin password is only ever held as a scrypt hash, the TOTP secret stays
 * in process memory, and it is discarded when the process exits.
 */

export interface DevAdminAccount {
  id: string;
  username: string;
  passwordHash: string;
  totpSecret: string | null;
  /** Highest accepted TOTP step (SEC-H1 replay protection). Null until first MFA login. */
  lastTotpStep: number | null;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  status: "invited" | "active" | "suspended";
  roles: AdminRole[];
  /** Link to the existing platform user this admin was provisioned from. */
  userId: string | null;
  /** One-time temporary credential, stored only as a hash. Cleared on setup. */
  tempCredentialHash: string | null;
  /** Per-admin permission overrides (grant/revoke on top of roles). */
  permissionOverrides: PermissionOverride[];
  createdAt: number;
}

export interface DevAdminRecoveryCode {
  id: string;
  adminId: string;
  codeHash: string;
  usedAt: number | null;
  createdAt: number;
}

export interface DevAdminSession {
  id: string;
  adminId: string;
  sessionHash: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  revokedAt: number | null;
}

export interface DevAdminSecurityEvent {
  id: string;
  adminId: string | null;
  event: string;
  severity: "info" | "warning" | "critical";
  ipHash: string | null;
  meta: Record<string, unknown>;
  createdAt: number;
}

/**
 * Login throttle state (SEC-H3). Keyed by canonical username and by IP hash.
 * `failures` is a sliding window of failure timestamps; `lockedUntil` is set
 * when the window trips the threshold (exponential backoff).
 */
export interface DevAdminThrottle {
  failures: number[];
  lockedUntil: number | null;
}

interface DevAdminStore {
  accounts: Map<string, DevAdminAccount>;
  accountsByUsername: Map<string, string>;
  sessions: Map<string, DevAdminSession>;
  events: DevAdminSecurityEvent[];
  recoveryCodes: DevAdminRecoveryCode[];
  /** SEC-H3: per-username and per-IP login throttle buckets. */
  throttles: Map<string, DevAdminThrottle>;
}

const globalForAdmin = globalThis as unknown as { __planchieAdminStore?: DevAdminStore };

function store(): DevAdminStore {
  if (!globalForAdmin.__planchieAdminStore) {
    globalForAdmin.__planchieAdminStore = {
      accounts: new Map(),
      accountsByUsername: new Map(),
      sessions: new Map(),
      events: [],
      recoveryCodes: [],
      throttles: new Map(),
    };
  }
  return globalForAdmin.__planchieAdminStore;
}

/** True only in an explicit, non-production dev session (same gate as auth). */
export function isAdminDevMode(): boolean {
  return isDevAuthMode();
}

export function devId(): string {
  return randomUUID();
}

// ── Accounts ───────────────────────────────────────────────────────────────

export function devUpsertAdminAccount(account: DevAdminAccount): void {
  const s = store();
  s.accounts.set(account.id, account);
  s.accountsByUsername.set(account.username, account.id);
}

export function devFindAdminByUsername(username: string): DevAdminAccount | null {
  const id = store().accountsByUsername.get(username);
  return id ? (store().accounts.get(id) ?? null) : null;
}

export function devFindAdminById(id: string): DevAdminAccount | null {
  return store().accounts.get(id) ?? null;
}

export function devListAdminAccounts(): DevAdminAccount[] {
  return [...store().accounts.values()];
}

export function devUpdateAdminAccount(id: string, patch: Partial<DevAdminAccount>): void {
  const s = store();
  const account = s.accounts.get(id);
  if (!account) return;
  Object.assign(account, patch);
  s.accounts.set(id, account);
  if (patch.username !== undefined) s.accountsByUsername.set(patch.username, id);
}

/** Find the admin provisioned from a given platform user, if any. */
export function devFindAdminByUserId(userId: string): DevAdminAccount | null {
  for (const a of store().accounts.values()) {
    if (a.userId === userId) return a;
  }
  return null;
}

/** Replace an admin's permission overrides wholesale (grant/revoke rows). */
export function devSetAdminPermissionOverrides(
  adminId: string,
  overrides: PermissionOverride[],
): void {
  const account = store().accounts.get(adminId);
  if (!account) return;
  account.permissionOverrides = overrides;
}

// ── Sessions ───────────────────────────────────────────────────────────────

export function devCreateAdminSession(input: {
  adminId: string;
  sessionHash: string;
  expiresAt: number;
}): DevAdminSession {
  const now = Date.now();
  const session: DevAdminSession = {
    id: devId(),
    adminId: input.adminId,
    sessionHash: input.sessionHash,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: input.expiresAt,
    revokedAt: null,
  };
  store().sessions.set(session.sessionHash, session);
  return session;
}

export function devFindAdminSession(sessionHash: string): DevAdminSession | null {
  return store().sessions.get(sessionHash) ?? null;
}

export function devTouchAdminSession(sessionHash: string): void {
  const s = store().sessions.get(sessionHash);
  if (s) s.lastSeenAt = Date.now();
}

export function devRevokeAdminSession(sessionHash: string): void {
  const s = store().sessions.get(sessionHash);
  if (s) s.revokedAt = Date.now();
}

export function devRevokeAllAdminSessions(adminId: string): void {
  for (const s of store().sessions.values()) {
    if (s.adminId === adminId && s.revokedAt === null) s.revokedAt = Date.now();
  }
}

// ── Security events ────────────────────────────────────────────────────────

export function devAppendSecurityEvent(
  event: Omit<DevAdminSecurityEvent, "id" | "createdAt">,
): void {
  store().events.push({ ...event, id: devId(), createdAt: Date.now() });
}

export function devListSecurityEvents(): DevAdminSecurityEvent[] {
  return [...store().events];
}

// ── Recovery codes (SEC-H2) ─────────────────────────────────────────────────

/** Replace all of an admin's recovery codes with a fresh set (hashes only). */
export function devReplaceRecoveryCodes(adminId: string, codeHashes: string[]): void {
  const s = store();
  s.recoveryCodes = s.recoveryCodes.filter((c) => c.adminId !== adminId);
  const now = Date.now();
  for (const codeHash of codeHashes) {
    s.recoveryCodes.push({ id: devId(), adminId, codeHash, usedAt: null, createdAt: now });
  }
}

/** Find an unused recovery code by its hash for a given admin. */
export function devFindUnusedRecoveryCode(
  adminId: string,
  codeHash: string,
): DevAdminRecoveryCode | null {
  return (
    store().recoveryCodes.find(
      (c) => c.adminId === adminId && c.codeHash === codeHash && c.usedAt === null,
    ) ?? null
  );
}

/** Mark a recovery code used (single-use). */
export function devMarkRecoveryCodeUsed(id: string): void {
  const code = store().recoveryCodes.find((c) => c.id === id);
  if (code) code.usedAt = Date.now();
}

/** Count an admin's remaining (unused) recovery codes. */
export function devCountUnusedRecoveryCodes(adminId: string): number {
  return store().recoveryCodes.filter((c) => c.adminId === adminId && c.usedAt === null).length;
}

// ── Login throttle (SEC-H3) ────────────────────────────────────────────────

export function devGetThrottle(key: string): DevAdminThrottle | null {
  return store().throttles.get(key) ?? null;
}

export function devSetThrottle(key: string, throttle: DevAdminThrottle): void {
  store().throttles.set(key, throttle);
}

export function devClearThrottle(key: string): void {
  store().throttles.delete(key);
}

/** Test-only: wipe the in-memory admin store. */
export function devResetAdminStore(): void {
  globalForAdmin.__planchieAdminStore = undefined;
}
