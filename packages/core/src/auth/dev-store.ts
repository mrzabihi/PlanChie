/**
 * In-memory auth store for LOCAL DEVELOPMENT when no database is available.
 *
 * ── Security model (fail-closed) ──────────────────────────────────────────
 * This module is ONLY active when BOTH conditions hold:
 *   1. `NODE_ENV !== "production"`  (never on staging/production builds)
 *   2. `AUTH_DEV_MODE === "1"`      (explicit opt-in via a git-ignored env file)
 *
 * If either condition fails, every helper here reports "inactive" and the
 * real database-backed use-cases run instead. There is no code path where a
 * production build can fall back to this store.
 *
 * ── What it stores ────────────────────────────────────────────────────────
 * Only hashes and opaque ids — never a raw OTP, phone number, or session
 * token. The dev OTP code defaults to `405405` (a non-secret local fixture) and
 * can be overridden with `DEV_OTP_CODE` (env). It is never logged, returned in
 * an API response, or shipped in the client bundle.
 *
 * The store lives on `globalThis` so it survives Next.js hot reloads within a
 * single dev process, and is discarded when the process exits.
 */

const DEV_OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes in dev (more forgiving than prod)
const DEV_MAX_ATTEMPTS = 5;

export interface DevChallenge {
  id: string;
  identifierHash: string;
  channel: "sms" | "email";
  otpHash: string;
  attempts: number;
  maxAttempts: number;
  createdAt: number;
  expiresAt: number;
  consumedAt: number | null;
}

export interface DevUser {
  id: string;
  phoneHash: string | null;
  email: string | null;
  status: "active" | "suspended" | "deleted";
  /**
   * R2+: 'user' | 'curator' | 'admin'. Dev users are 'user' unless the
   * magazine demo seed creates them with a higher role (see
   * magazine/seed-demo.ts). Mirrors the production `user.role` column.
   */
  role: "user" | "curator" | "admin";
  /**
   * SE01: optional category scoping for curators. NULL = reviews everything;
   * otherwise only plans whose `world` is in this set.
   */
  reviewWorlds: string[] | null;
  /** Display name for editorial surfaces (magazine bylines etc.). */
  displayName: string | null;
  /** Canonical public username (handle), or null when not yet chosen. */
  handle: string | null;
  /**
   * ST07: consent for personalization (interests bias + search history).
   * Mirrors the production `user.taste_consent` column — privacy-first default
   * false, so a shared device shows generic recommendations until the owner
   * explicitly opts in.
   */
  tasteConsent: boolean;
  /**
   * ST09: explicit opt-in for precise location. Mirrors the production
   * `user.precise_location_consent` column — privacy-first default false, so
   * GPS is never turned on automatically and the city is changed manually.
   */
  preciseLocationConsent: boolean;
  /**
   * ST05: recoverable copy of the phone (AES-256-GCM, `phone_enc` in prod),
   * used ONLY to address the previous authorized path when the login method
   * changes. Null when no key is configured or the account is email-based.
   */
  phoneEnc: string | null;
  createdAt: number;
}

export interface DevSession {
  id: string;
  userId: string;
  sessionHash: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
  revokedAt: number | null;
}

interface DevStore {
  challenges: Map<string, DevChallenge>;
  users: Map<string, DevUser>; // keyed by user id
  usersByIdentifier: Map<string, string>; // identifierHash/email -> userId
  sessions: Map<string, DevSession>; // keyed by sessionHash
}

const globalForDev = globalThis as unknown as { __planchieDevStore?: DevStore };

function store(): DevStore {
  if (!globalForDev.__planchieDevStore) {
    globalForDev.__planchieDevStore = {
      challenges: new Map(),
      users: new Map(),
      usersByIdentifier: new Map(),
      sessions: new Map(),
    };
  }
  return globalForDev.__planchieDevStore;
}

/**
 * True only in an explicit, non-production dev session. This is the single
 * gate every dev-store call site must check.
 */
export function isDevAuthMode(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return process.env.AUTH_DEV_MODE === "1";
}

/**
 * The fixed development OTP code. Defaults to `405405` so local login/signup
 * works out of the box; `DEV_OTP_CODE` (env) overrides it. Returns null when
 * dev mode is off or the configured value is malformed. Never logged or
 * returned to the client.
 *
 * The code is always 6 digits, matching production. Production never reaches
 * this function — `isDevAuthMode()` is false there.
 */
export const DEV_OTP_DEFAULT = "405405";

export function devOtpCode(): string | null {
  if (!isDevAuthMode()) return null;
  const raw = process.env.DEV_OTP_CODE?.trim();
  const code = raw && /^\d{6}$/.test(raw) ? raw : DEV_OTP_DEFAULT;
  return code;
}

/**
 * Every code accepted in dev mode: the configured `DEV_OTP_CODE` (if any) plus
 * the fixed default `405405`. The default is always accepted so local login works
 * out of the box even when a stale `DEV_OTP_CODE` is present in `.env.local`;
 * the configured code stays valid so existing e2e scripts keep working. Empty
 * outside dev mode.
 */
export function devOtpCodes(): string[] {
  if (!isDevAuthMode()) return [];
  const codes = new Set<string>([DEV_OTP_DEFAULT]);
  const raw = process.env.DEV_OTP_CODE?.trim();
  if (raw && /^\d{6}$/.test(raw)) codes.add(raw);
  return [...codes];
}

/** The OTP length for the client input: always 6 (dev and production). */
export function devOtpLength(): number {
  return 6;
}

/** A short, opaque id for dev records (not security-sensitive). */
export function devId(): string {
  return `dev_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

// ── Challenges ────────────────────────────────────────────────────────────

export function devCreateChallenge(input: {
  identifierHash: string;
  channel: "sms" | "email";
  otpHash: string;
}): DevChallenge {
  const now = Date.now();
  const challenge: DevChallenge = {
    id: devId(),
    identifierHash: input.identifierHash,
    channel: input.channel,
    otpHash: input.otpHash,
    attempts: 0,
    maxAttempts: DEV_MAX_ATTEMPTS,
    createdAt: now,
    expiresAt: now + DEV_OTP_TTL_MS,
    consumedAt: null,
  };
  store().challenges.set(challenge.id, challenge);
  return challenge;
}

/** Latest unconsumed, unexpired challenge for an identifier, or null. */
export function devFindChallenge(identifierHash: string): DevChallenge | null {
  const now = Date.now();
  let latest: DevChallenge | null = null;
  for (const c of store().challenges.values()) {
    if (c.identifierHash !== identifierHash) continue;
    if (c.consumedAt !== null) continue;
    if (c.expiresAt <= now) continue;
    if (!latest || c.createdAt > latest.createdAt) latest = c;
  }
  return latest;
}

export function devIncrementAttempts(challengeId: string): void {
  const c = store().challenges.get(challengeId);
  if (c) c.attempts += 1;
}

export function devConsumeChallenge(challengeId: string): void {
  const c = store().challenges.get(challengeId);
  if (c) c.consumedAt = Date.now();
}

// ── Users ─────────────────────────────────────────────────────────────────

export function devFindUserByIdentifier(identifierHash: string): DevUser | null {
  const id = store().usersByIdentifier.get(identifierHash);
  if (!id) return null;
  return store().users.get(id) ?? null;
}

export function devCreateUser(input: {
  identifierHash: string;
  isEmail: boolean;
  role?: "user" | "curator" | "admin";
  reviewWorlds?: string[] | null;
  displayName?: string;
  /** ST05: encrypted phone for the previous-path alert (optional). */
  phoneEnc?: string | null;
}): DevUser {
  const user: DevUser = {
    id: devId(),
    phoneHash: input.isEmail ? null : input.identifierHash,
    email: input.isEmail ? input.identifierHash : null,
    status: "active",
    role: input.role ?? "user",
    reviewWorlds: input.reviewWorlds ?? null,
    displayName: input.displayName ?? null,
    handle: null,
    tasteConsent: false,
    preciseLocationConsent: false,
    phoneEnc: input.phoneEnc ?? null,
    createdAt: Date.now(),
  };
  store().users.set(user.id, user);
  store().usersByIdentifier.set(input.identifierHash, user.id);
  return user;
}

/** Promote an existing dev user — magazine demo seed uses this. */
export function devSetUserRole(
  userId: string,
  role: "user" | "curator" | "admin",
  displayName?: string,
): void {
  const u = store().users.get(userId);
  if (!u) return;
  u.role = role;
  if (displayName) u.displayName = displayName;
}

// ── Sessions ──────────────────────────────────────────────────────────────

export function devCreateSession(input: {
  userId: string;
  sessionHash: string;
  expiresAt: number;
}): DevSession {
  const now = Date.now();
  const session: DevSession = {
    id: devId(),
    userId: input.userId,
    sessionHash: input.sessionHash,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: input.expiresAt,
    revokedAt: null,
  };
  store().sessions.set(session.sessionHash, session);
  return session;
}

export function devFindSession(sessionHash: string): DevSession | null {
  return store().sessions.get(sessionHash) ?? null;
}

export function devTouchSession(sessionHash: string): void {
  const s = store().sessions.get(sessionHash);
  if (s) s.lastSeenAt = Date.now();
}

export function devRevokeSession(sessionHash: string): void {
  const s = store().sessions.get(sessionHash);
  if (s) s.revokedAt = Date.now();
}

/**
 * ST04: rotate a session's token in place. The old hash is removed from the
 * lookup map and the same session record (same id, same createdAt) is re-keyed
 * under the new hash, so the session list keeps one row and the old token is
 * rejected immediately. Returns false when the old hash is unknown or revoked.
 */
export function devRotateSession(
  oldHash: string,
  newHash: string,
  expiresAt: number,
): boolean {
  const s = store().sessions.get(oldHash);
  if (!s || s.revokedAt !== null) return false;
  store().sessions.delete(oldHash);
  s.sessionHash = newHash;
  s.expiresAt = expiresAt;
  s.lastSeenAt = Date.now();
  store().sessions.set(newHash, s);
  return true;
}

export function devRevokeAllSessions(userId: string): void {
  for (const s of store().sessions.values()) {
    if (s.userId === userId && s.revokedAt === null) s.revokedAt = Date.now();
  }
}

/** ST04: every session belonging to a user, newest first (including revoked). */
export function devListSessions(userId: string): DevSession[] {
  return [...store().sessions.values()]
    .filter((s) => s.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * ST04: revoke one session by id, scoped to its owner. Returns false when the
 * session does not exist, belongs to another user, or is already revoked.
 */
export function devRevokeSessionById(userId: string, sessionId: string): boolean {
  for (const s of store().sessions.values()) {
    if (s.id === sessionId && s.userId === userId && s.revokedAt === null) {
      s.revokedAt = Date.now();
      return true;
    }
  }
  return false;
}

export function devGetUser(userId: string): DevUser | null {
  return store().users.get(userId) ?? null;
}

/** Find an active user by email (case-insensitive). Used for uniqueness checks. */
export function devFindUserByEmail(email: string): DevUser | null {
  const target = email.trim().toLowerCase();
  for (const u of store().users.values()) {
    if (u.status === "active" && u.email && u.email.toLowerCase() === target) return u;
  }
  return null;
}

/** Set a user's email in the dev store (profile email update). */
export function devSetUserEmail(userId: string, email: string): void {
  const u = store().users.get(userId);
  if (u) u.email = email;
}

/**
 * ST05: rebind a user's login identifier (email or phone) and keep the
 * identifier→user lookup map consistent. Returns false when the user is
 * missing or the new identifier is already bound to another user.
 */
export function devRebindUserIdentifier(
  userId: string,
  input: { identifierHash: string; isEmail: boolean; phoneEnc?: string | null },
): boolean {
  const s = store();
  const u = s.users.get(userId);
  if (!u) return false;
  const existingId = s.usersByIdentifier.get(input.identifierHash);
  if (existingId && existingId !== userId) return false;
  // Drop the old identifier mapping(s) for this user so the previous login
  // method no longer resolves to the account.
  if (u.phoneHash) s.usersByIdentifier.delete(u.phoneHash);
  if (u.email) s.usersByIdentifier.delete(u.email);
  if (input.isEmail) {
    u.email = input.identifierHash;
    u.phoneHash = null;
    u.phoneEnc = null;
  } else {
    u.phoneHash = input.identifierHash;
    u.email = null;
    u.phoneEnc = input.phoneEnc ?? null;
  }
  s.usersByIdentifier.set(input.identifierHash, userId);
  return true;
}

/**
 * Find the user holding a canonical handle (case-insensitive, exact).
 *
 * PR04: matches ANY status, mirroring the production `user_handle_uq` unique
 * index (which covers every row, not only active ones). A suspended or
 * soft-deleted account still holds its handle, so the dev store must not
 * report it as free.
 */
export function devFindUserByHandle(handle: string): DevUser | null {
  const target = handle.trim().toLowerCase();
  for (const u of store().users.values()) {
    if (u.handle && u.handle.toLowerCase() === target) return u;
  }
  return null;
}

/** Set a user's canonical handle in the dev store (username update). */
export function devSetUserHandle(userId: string, handle: string): void {
  const u = store().users.get(userId);
  if (u) u.handle = handle;
}

/** ST07: read a user's personalization consent (default false). */
export function devGetTasteConsent(userId: string): boolean {
  return store().users.get(userId)?.tasteConsent ?? false;
}

/** ST07: set a user's personalization consent. Returns false if no such user. */
export function devSetTasteConsent(userId: string, consent: boolean): boolean {
  const u = store().users.get(userId);
  if (!u) return false;
  u.tasteConsent = consent;
  return true;
}

/** ST09: read a user's precise-location consent. Default false. */
export function devGetPreciseLocationConsent(userId: string): boolean {
  return store().users.get(userId)?.preciseLocationConsent ?? false;
}

/** ST09: set a user's precise-location consent. Returns false if no such user. */
export function devSetPreciseLocationConsent(userId: string, consent: boolean): boolean {
  const u = store().users.get(userId);
  if (!u) return false;
  u.preciseLocationConsent = consent;
  return true;
}

/**
 * Admin-only read of every user row (dev/no-DB mode). This crosses the
 * per-user boundary, so it must only ever be called from a role-gated admin
 * readmodel — never from a member-facing path. Returns copies so a caller
 * cannot mutate the store.
 */
export function devListUsers(): DevUser[] {
  return [...store().users.values()].map((u) => ({ ...u }));
}

export function devDeleteUser(userId: string): void {
  const u = store().users.get(userId);
  if (u) u.status = "deleted";
}

/**
 * Set a user's status (admin suspend / reactivate). Returns the previous status
 * so the caller can record a before/after audit row, or null if no such user.
 */
export function devSetUserStatus(userId: string, status: "active" | "suspended"): string | null {
  const u = store().users.get(userId);
  if (!u) return null;
  const before = u.status;
  u.status = status;
  return before;
}

/**
 * Clear the in-memory user store. Test-only: the globalThis-backed store leaks
 * across cases, so suites that create users must reset it in `beforeEach`.
 */
export function devResetUserStore(): void {
  const s = store();
  s.users.clear();
  s.usersByIdentifier.clear();
}

// ── Rate limiting ─────────────────────────────────────────────────────────
// A small in-memory sliding-window limiter. It is process-local (fine for a
// single dev instance and as a baseline); a multi-instance deployment should
// back this with Redis (ADR-0013) — the interface stays the same.

interface RateBucket {
  hits: number[];
}

const globalForRate = globalThis as unknown as {
  __planchieRateBuckets?: Map<string, RateBucket>;
};

function rateBuckets(): Map<string, RateBucket> {
  if (!globalForRate.__planchieRateBuckets) {
    globalForRate.__planchieRateBuckets = new Map();
  }
  return globalForRate.__planchieRateBuckets;
}

/**
 * Returns true if the action is allowed, false if the limit is exceeded.
 * Records the hit when allowed. `key` should scope the limit (e.g.
 * `otp:request:<identifierHash>` or `otp:request:ip:<ip>`).
 */
export function rateLimitAllow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const buckets = rateBuckets();
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);
  if (bucket.hits.length >= limit) {
    buckets.set(key, bucket);
    return false;
  }
  bucket.hits.push(now);
  buckets.set(key, bucket);
  return true;
}

/**
 * SE05 — how long until the key's oldest hit leaves the window, in seconds
 * (rounded up, at least 1). Returns 0 when the key is not currently limited.
 * Used to send a visible `Retry-After` header and let the client show a wait.
 */
export function rateLimitRetryAfterSeconds(key: string, limit: number, windowMs: number): number {
  const now = Date.now();
  const bucket = rateBuckets().get(key);
  if (!bucket) return 0;
  const hits = bucket.hits.filter((t) => now - t < windowMs);
  if (hits.length < limit) return 0;
  const oldest = Math.min(...hits);
  return Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
}

/**
 * SE05 — check + record in one call, returning the retry-after seconds when
 * blocked (0 when allowed). Callers that need a visible limit use this so the
 * limit is checked BEFORE any expensive work (DB read, decode, SMS send).
 */
export function rateLimitCheck(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } {
  if (rateLimitAllow(key, limit, windowMs)) return { allowed: true, retryAfterSeconds: 0 };
  return { allowed: false, retryAfterSeconds: rateLimitRetryAfterSeconds(key, limit, windowMs) };
}

/** Test-only: clear all rate-limit buckets. */
export function devResetRateLimits(): void {
  rateBuckets().clear();
}
