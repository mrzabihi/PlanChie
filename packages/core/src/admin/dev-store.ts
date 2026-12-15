import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isDevAuthMode } from "../auth/dev-store";
import type { AdminRole, PermissionOverride } from "./permissions";

/**
 * Store for the Admin Control Center in LOCAL DEVELOPMENT only.
 *
 * Reuses the SAME gate as the public auth dev store (`AUTH_DEV_MODE`), so the
 * whole no-DB mode stays on one switch. It is never reachable in a production
 * build.
 *
 * Persistence: the account directory (accounts, recovery codes, approvals,
 * security events) is mirrored to a gitignored JSON file so a locally set-up
 * admin — password hash + TOTP secret — survives a dev-server restart. Without
 * this, every restart wiped the account and the operator could never log in
 * again with the credentials they had enrolled. Sessions and login throttles
 * are deliberately NOT persisted: a restart should invalidate sessions.
 *
 * SECURITY: the persisted file holds scrypt password hashes and TOTP secrets.
 * It is dev-only, lives under the app directory, and MUST stay gitignored. It
 * is never written when `NODE_ENV === "test"` (keeps tests isolated) or when
 * dev mode is off.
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

/** Append-only admin action audit row (Phase 2, P2.3). */
export interface DevAdminActionLog {
  id: string;
  adminId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
  approvalId: string | null;
  ipHash: string | null;
  createdAt: number;
}

/** Maker-checker approval request (Phase 2). */
export interface DevAdminApproval {
  id: string;
  permission: string;
  action: string;
  entityType: string;
  entityId: string | null;
  payload: Record<string, unknown>;
  reason: string;
  status: "pending" | "approved" | "rejected" | "expired";
  makerAdminId: string;
  checkerAdminId: string | null;
  result: Record<string, unknown> | null;
  checkerNote: string | null;
  createdAt: number;
  decidedAt: number | null;
  expiresAt: number;
}

interface DevAdminStore {
  accounts: Map<string, DevAdminAccount>;
  accountsByUsername: Map<string, string>;
  sessions: Map<string, DevAdminSession>;
  events: DevAdminSecurityEvent[];
  recoveryCodes: DevAdminRecoveryCode[];
  /** SEC-H3: per-username and per-IP login throttle buckets. */
  throttles: Map<string, DevAdminThrottle>;
  /** Phase 2: maker-checker approval requests. */
  approvals: Map<string, DevAdminApproval>;
  /** Phase 2, P2.3: append-only admin action audit log. */
  actionLog: DevAdminActionLog[];
}

const globalForAdmin = globalThis as unknown as { __planchieAdminStore?: DevAdminStore };

/**
 * Dev-only persistence file. Resolved lazily so tests (which set NODE_ENV=test)
 * never touch disk. The path is relative to the process CWD (the app dir when
 * run via `pnpm dev`), and the file is gitignored.
 *
 * `PLANCHIE_ADMIN_DEV_STORE` overrides the filename. QA scripts that run the
 * destructive first-run setup flow MUST point it at a throwaway file — running
 * setup against the shared store overwrites the operator's real password hash
 * and TOTP secret (the 2026-12-15 lockout). See scripts/snapshot-admin.mjs.
 */
const PERSIST_FILE = process.env.PLANCHIE_ADMIN_DEV_STORE || ".planchie-admin-dev.json";

function persistenceEnabled(): boolean {
  return isDevAuthMode() && process.env.NODE_ENV !== "test";
}

interface PersistedShape {
  accounts: DevAdminAccount[];
  recoveryCodes: DevAdminRecoveryCode[];
  events: DevAdminSecurityEvent[];
  approvals: DevAdminApproval[];
  actionLog: DevAdminActionLog[];
}

function loadPersisted(): Partial<PersistedShape> {
  if (!persistenceEnabled()) return {};
  try {
    const path = join(process.cwd(), PERSIST_FILE);
    if (!existsSync(path)) return {};
    const raw = readFileSync(path, "utf8");
    const parsed = JSON.parse(raw) as Partial<PersistedShape>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    // A corrupt file must never block login; start fresh.
    return {};
  }
}

/** Mirror the durable parts of the store to disk (best-effort, dev only). */
function persist(): void {
  if (!persistenceEnabled()) return;
  const s = globalForAdmin.__planchieAdminStore;
  if (!s) return;
  try {
    const shape: PersistedShape = {
      accounts: [...s.accounts.values()],
      recoveryCodes: s.recoveryCodes,
      events: s.events,
      approvals: [...s.approvals.values()],
      actionLog: s.actionLog,
    };
    writeFileSync(join(process.cwd(), PERSIST_FILE), JSON.stringify(shape), "utf8");
  } catch {
    // Persistence is a convenience; never let it break a request.
  }
}

function store(): DevAdminStore {
  if (!globalForAdmin.__planchieAdminStore) {
    const persisted = loadPersisted();
    const accounts = new Map<string, DevAdminAccount>();
    const accountsByUsername = new Map<string, string>();
    for (const a of persisted.accounts ?? []) {
      accounts.set(a.id, a);
      accountsByUsername.set(a.username, a.id);
    }
    const approvals = new Map<string, DevAdminApproval>();
    for (const a of persisted.approvals ?? []) approvals.set(a.id, a);

    globalForAdmin.__planchieAdminStore = {
      accounts,
      accountsByUsername,
      sessions: new Map(),
      events: persisted.events ?? [],
      recoveryCodes: persisted.recoveryCodes ?? [],
      throttles: new Map(),
      approvals,
      actionLog: persisted.actionLog ?? [],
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
  persist();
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
  persist();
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
  persist();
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
  persist();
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
  persist();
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
  if (code) {
    code.usedAt = Date.now();
    persist();
  }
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

// ── Maker-checker approvals (Phase 2) ───────────────────────────────────────

export function devCreateApproval(approval: DevAdminApproval): void {
  store().approvals.set(approval.id, approval);
  persist();
}

export function devFindApproval(id: string): DevAdminApproval | null {
  return store().approvals.get(id) ?? null;
}

export function devUpdateApproval(id: string, patch: Partial<DevAdminApproval>): void {
  const a = store().approvals.get(id);
  if (a) {
    Object.assign(a, patch);
    persist();
  }
}

export function devListApprovals(filter?: {
  status?: DevAdminApproval["status"];
  makerAdminId?: string;
}): DevAdminApproval[] {
  let rows = [...store().approvals.values()];
  if (filter?.status) rows = rows.filter((a) => a.status === filter.status);
  if (filter?.makerAdminId) rows = rows.filter((a) => a.makerAdminId === filter.makerAdminId);
  return rows.sort((a, b) => b.createdAt - a.createdAt);
}

// ── Admin action audit log (Phase 2, P2.3) ──────────────────────────────────

/** Append one immutable audit row. There is deliberately no update/delete. */
export function devAppendActionLog(row: DevAdminActionLog): void {
  store().actionLog.push(row);
  persist();
}

export function devListActionLog(filter?: {
  entityType?: string;
  entityId?: string;
  adminId?: string;
  action?: string;
  limit?: number;
}): DevAdminActionLog[] {
  let rows = [...store().actionLog];
  if (filter?.entityType) rows = rows.filter((r) => r.entityType === filter.entityType);
  if (filter?.entityId) rows = rows.filter((r) => r.entityId === filter.entityId);
  if (filter?.adminId) rows = rows.filter((r) => r.adminId === filter.adminId);
  if (filter?.action) rows = rows.filter((r) => r.action === filter.action);
  rows.sort((a, b) => b.createdAt - a.createdAt);
  return filter?.limit ? rows.slice(0, filter.limit) : rows;
}

/** Test-only: wipe the in-memory admin store. */
export function devResetAdminStore(): void {
  globalForAdmin.__planchieAdminStore = undefined;
}
