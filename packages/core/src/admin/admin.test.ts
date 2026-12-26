import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  bootstrapAdmin,
  BOOTSTRAP_USERNAME,
  canonicalizeUsername,
  completeAdminSetup,
  loginAdmin,
  logoutAdmin,
  validateAdminSession,
} from "./index";
import {
  devFindAdminByUsername,
  devFindAdminSession,
  devListSecurityEvents,
  devResetAdminStore,
  devUpdateAdminAccount,
} from "./dev-store";
import { ADMIN_IDLE_TTL_MS, ADMIN_SESSION_TTL_MS } from "./session.usecase";
import { sha256 } from "../auth/crypto";
import { hashPassword, MIN_PASSWORD_LENGTH, needsPasswordRehash, verifyPassword } from "./password";
import * as argon2 from "argon2";
import { randomBytes, scrypt as _scrypt } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(_scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number },
) => Promise<Buffer>;

/** Reproduce the pre-P0-4 scrypt hash format for legacy-verify tests. */
async function legacyScryptHash(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 32, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString("hex")}$${key.toString("hex")}`;
}
import {
  base32Decode,
  base32Encode,
  generateTotpSecret,
  totpCode,
  totpProvisioningUri,
  totpVerify,
  totpVerifyStep,
} from "./totp";
import { recordTotpStep, updateAdminCredential } from "./repository";
import {
  generateRecoveryCodes,
  remainingRecoveryCodes,
  useRecoveryCode,
} from "./recovery.usecase";
import {
  BASE_LOCK_MS,
  MAX_FAILURES,
  MAX_LOCK_MS,
  WINDOW_MS,
  evaluateThrottle,
  recordFailure,
  recordSuccess,
} from "./throttle";
import {
  can,
  canAny,
  isMakerChecker,
  permissionsForRole,
  rolesCan,
} from "./permissions";

/**
 * Phase 1 — Admin Control Center core tests. The auth/session flows run on the
 * dev (no-DB) path (`AUTH_DEV_MODE=1`), which is the exact same logic the DB
 * path runs (the conditional branches are mirror images). RBAC / password /
 * TOTP are pure and environment-free.
 */

const SECRET_KEYS = ["NODE_ENV", "AUTH_DEV_MODE", "PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD"] as const;

function snapshot(): Record<(typeof SECRET_KEYS)[number], string | undefined> {
  return Object.fromEntries(SECRET_KEYS.map((k) => [k, process.env[k]])) as Record<
    (typeof SECRET_KEYS)[number],
    string | undefined
  >;
}

function restore(prev: Record<(typeof SECRET_KEYS)[number], string | undefined>): void {
  for (const k of SECRET_KEYS) {
    if (prev[k] === undefined) delete process.env[k];
    else process.env[k] = prev[k];
  }
}

let saved = snapshot();

beforeEach(() => {
  devResetAdminStore();
  process.env.NODE_ENV = "test";
  process.env.AUTH_DEV_MODE = "1";
});

afterEach(() => {
  restore(saved);
  saved = snapshot();
});

// ── RBAC ────────────────────────────────────────────────────────────────────

describe("admin permissions", () => {
  it("super_admin holds every permission; viewer only reads", () => {
    expect(can("super_admin", "admin.finance.settle")).toBe(true);
    expect(can("super_admin", "admin.flag.write")).toBe(true);
    expect(can("viewer", "admin.finance.settle")).toBe(false);
    expect(can("viewer", "admin.user.read")).toBe(true);
    expect(can("viewer", "admin.user.suspend")).toBe(false);
  });

  it("finance_officer can settle but not assign roles or publish content", () => {
    expect(can("finance_officer", "admin.finance.settle")).toBe(true);
    expect(can("finance_officer", "admin.order.refund")).toBe(true);
    expect(can("finance_officer", "admin.account.role.assign")).toBe(false);
    expect(can("finance_officer", "admin.content.publish")).toBe(false);
  });

  it("content_editor writes/publishes content but never touches money", () => {
    expect(can("content_editor", "admin.content.write")).toBe(true);
    expect(can("content_editor", "admin.content.publish")).toBe(true);
    expect(can("content_editor", "admin.finance.refund")).toBe(false);
  });

  it("support_agent reads and responds but cannot moderate plans", () => {
    expect(can("support_agent", "admin.complaint.respond")).toBe(true);
    expect(can("support_agent", "admin.comms.send")).toBe(true);
    expect(can("support_agent", "admin.plan.moderate")).toBe(false);
  });

  it("maker-checker flags exactly the money/membership/permission actions", () => {
    expect(isMakerChecker("admin.order.refund")).toBe(true);
    expect(isMakerChecker("admin.finance.settle")).toBe(true);
    expect(isMakerChecker("admin.user.suspend")).toBe(true);
    expect(isMakerChecker("admin.account.role.assign")).toBe(true);
    expect(isMakerChecker("admin.content.publish")).toBe(false);
    expect(isMakerChecker("admin.user.read")).toBe(false);
  });

  it("rolesCan / canAny / permissionsForRole aggregate correctly", () => {
    expect(rolesCan(["viewer", "finance_officer"], "admin.finance.settle")).toBe(true);
    expect(rolesCan(["viewer"], "admin.finance.settle")).toBe(false);
    expect(canAny("content_editor", ["admin.content.publish", "admin.finance.settle"])).toBe(true);
    expect(canAny("viewer", ["admin.content.publish", "admin.finance.settle"])).toBe(false);
    expect(permissionsForRole("viewer").has("admin.finance.ledger.read")).toBe(true);
    expect(permissionsForRole("viewer").has("admin.finance.settle")).toBe(false);
  });
});

// ── Password (Argon2id, legacy scrypt verify + rehash-on-login) ─────────────

describe("admin password hashing", () => {
  it("hashes and verifies round-trip; wrong password fails", async () => {
    const hash = await hashPassword("correct-horse-battery");
    expect(hash.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);
    expect(await verifyPassword("correct-horse-battery", hash)).toBe(true);
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("salts independently (same password, different hash)", async () => {
    const a = await hashPassword("same-password");
    const b = await hashPassword("same-password");
    expect(a).not.toBe(b);
    expect(await verifyPassword("same-password", a)).toBe(true);
    expect(await verifyPassword("same-password", b)).toBe(true);
  });

  it("returns false (never throws) on a malformed hash", async () => {
    expect(await verifyPassword("x", "not-a-hash")).toBe(false);
    expect(await verifyPassword("x", "scrypt$1$2$3$zz$zz")).toBe(false);
    expect(await verifyPassword("x", "$argon2id$broken")).toBe(false);
  });

  it("still verifies a legacy scrypt hash and flags it for rehash", async () => {
    // A real legacy scrypt hash of "legacy-password" (N=16384, r=8, p=1).
    const legacy = await legacyScryptHash("legacy-password");
    expect(legacy.startsWith("scrypt$16384$8$1$")).toBe(true);
    expect(await verifyPassword("legacy-password", legacy)).toBe(true);
    expect(await verifyPassword("wrong-password", legacy)).toBe(false);
    expect(needsPasswordRehash(legacy)).toBe(true);
  });

  it("does not flag a current Argon2id hash for rehash", async () => {
    const hash = await hashPassword("current-password");
    expect(needsPasswordRehash(hash)).toBe(false);
  });

  it("flags an Argon2id hash with weaker parameters for rehash", async () => {
    const weak = await argon2.hash("weak-params", {
      type: argon2.argon2id,
      memoryCost: 4096,
      timeCost: 1,
      parallelism: 1,
    });
    expect(needsPasswordRehash(weak)).toBe(true);
  });

  it("enforces the minimum password length constant (SEC-H5: 15)", () => {
    expect(MIN_PASSWORD_LENGTH).toBe(15);
  });
});

// ── TOTP (RFC 6238) ─────────────────────────────────────────────────────────

const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // base32("12345678901234567890")

describe("TOTP", () => {
  it("matches the RFC 6238 HMAC-SHA1 / 6-digit test vectors", () => {
    const vectors = [
      { seconds: 59, code: "287082" },
      { seconds: 1111111109, code: "081804" },
      { seconds: 1111111111, code: "050471" },
      { seconds: 1234567890, code: "005924" },
      { seconds: 2000000000, code: "279037" },
      { seconds: 20000000000, code: "353130" },
    ];
    for (const v of vectors) {
      expect(totpCode(RFC_SECRET, v.seconds * 1000)).toBe(v.code);
    }
  });

  it("base32 encode/decode round-trips", () => {
    const raw = Buffer.from("12345678901234567890", "utf8");
    expect(base32Encode(raw)).toBe(RFC_SECRET);
    expect(base32Decode(RFC_SECRET).toString("utf8")).toBe("12345678901234567890");
  });

  it("generates a 160-bit (20-byte) secret and verifies its own code", () => {
    const secret = generateTotpSecret();
    expect(base32Decode(secret).length).toBe(20);
    const code = totpCode(secret, Date.now());
    expect(/^\d{6}$/.test(code)).toBe(true);
    expect(totpVerify(secret, code)).toBe(true);
    expect(totpVerify(secret, "000000")).toBe(code === "000000" ? true : false);
  });

  it("accepts ±1 step (clock drift) and rejects otherwise", () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const prev = totpCode(secret, now - 30_000);
    const next = totpCode(secret, now + 30_000);
    expect(totpVerify(secret, prev, { timestampMs: now })).toBe(true);
    expect(totpVerify(secret, next, { timestampMs: now })).toBe(true);
    const far = totpCode(secret, now - 90_000);
    expect(totpVerify(secret, far, { timestampMs: now })).toBe(false);
  });

  it("rejects malformed codes", () => {
    expect(totpVerify(generateTotpSecret(), "12345")).toBe(false);
    expect(totpVerify(generateTotpSecret(), "abcdef")).toBe(false);
    expect(totpVerify(generateTotpSecret(), "")).toBe(false);
  });

  it("builds a valid otpauth:// provisioning URI", () => {
    const uri = totpProvisioningUri({ secret: RFC_SECRET, account: "Didevar_admin", issuer: "PlanChie" });
    expect(uri.startsWith("otpauth://totp/")).toBe(true);
    expect(uri).toContain(`secret=${RFC_SECRET}`);
    expect(uri).toContain("issuer=PlanChie");
    expect(uri).toContain("algorithm=SHA1");
    expect(uri).toContain("digits=6");
    expect(uri).toContain("period=30");
  });
});

// ── Bootstrap + login + first-run setup ─────────────────────────────────────

const BOOTSTRAP_SECRET = "a-strong-bootstrap-password";

describe("admin bootstrap", () => {
  it("creates the super_admin once and is idempotent", async () => {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    const first = await bootstrapAdmin();
    expect(first).toMatchObject({ created: true, username: "didevar_admin" });
    const second = await bootstrapAdmin();
    expect(second).toMatchObject({ created: false, reason: "already_exists" });
  });

  it("reports a missing secret (dev) instead of opening the door", async () => {
    delete process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD;
    const result = await bootstrapAdmin();
    expect(result).toMatchObject({ created: false, reason: "bootstrap_secret_missing" });
  });

  it("rejects a too-short bootstrap secret outside dev mode (production floor)", async () => {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = "short";
    // The 15-char ASVS floor applies whenever dev mode is off.
    const prev = process.env.AUTH_DEV_MODE;
    process.env.AUTH_DEV_MODE = "0";
    try {
      await expect(bootstrapAdmin()).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    } finally {
      if (prev === undefined) delete process.env.AUTH_DEV_MODE;
      else process.env.AUTH_DEV_MODE = prev;
    }
  });

  it("allows a short bootstrap secret in local dev mode (throwaway convenience)", async () => {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = "short";
    // Dev mode is on in this suite; a short local secret must not lock the
    // operator out of their own machine.
    const result = await bootstrapAdmin();
    expect(result).toMatchObject({ created: true, username: "didevar_admin" });
  });

  it("canonicalizes the bootstrap username to a single unique form", () => {
    expect(canonicalizeUsername("  Didevar_Admin  ")).toBe("didevar_admin");
    expect(canonicalizeUsername("DIDEVAR   ADMIN")).toBe("didevar admin");
    expect(BOOTSTRAP_USERNAME).toBe("Didevar_admin");
  });
});

describe("admin login", () => {
  async function boot() {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
  }

  it("rejects a wrong password and an unknown username identically", async () => {
    await boot();
    await expect(loginAdmin({ username: "didevar_admin", password: "wrong-password" })).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    await expect(loginAdmin({ username: "no-such-admin", password: BOOTSTRAP_SECRET })).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });

  it("first login returns requiresSetup and a working session", async () => {
    await boot();
    const result = await loginAdmin({ username: "Didevar_Admin", password: BOOTSTRAP_SECRET });
    expect(result.requiresSetup).toBe(true);
    expect(result.username).toBe("didevar_admin");
    const principal = await validateAdminSession(result.token);
    expect(principal).toMatchObject({
      username: "didevar_admin",
      mustChangePassword: true,
      roles: ["super_admin"],
    });
  });

  it("accepts the owner's short username alias Didevar", async () => {
    await boot();
    const result = await loginAdmin({ username: "Didevar", password: BOOTSTRAP_SECRET });
    expect(result.username).toBe("didevar_admin");
  });

  it("rehashes a legacy scrypt hash to Argon2id on successful login (P0-4)", async () => {
    await boot();
    const account = devFindAdminByUsername("didevar_admin");
    if (!account) throw new Error("expected the bootstrap account");
    const legacy = await legacyScryptHash(BOOTSTRAP_SECRET);
    devUpdateAdminAccount(account.id, { passwordHash: legacy, mustChangePassword: false });

    const result = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    expect(result.username).toBe("didevar_admin");

    const upgraded = devFindAdminByUsername("didevar_admin");
    expect(upgraded?.passwordHash.startsWith("$argon2id$v=19$m=19456,t=2,p=1$")).toBe(true);
    expect(upgraded?.passwordHash).not.toBe(legacy);
    expect(await verifyPassword(BOOTSTRAP_SECRET, upgraded?.passwordHash ?? "")).toBe(true);
    expect(devListSecurityEvents().some((e) => e.event === "password_rehashed")).toBe(true);

    // The upgraded hash still authenticates on the next login.
    const again = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    expect(again.username).toBe("didevar_admin");
  });

  it("does not rehash an already-current Argon2id hash", async () => {
    await boot();
    const before = devFindAdminByUsername("didevar_admin")?.passwordHash;
    expect(before?.startsWith("$argon2id$")).toBe(true);
    await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    const after = devFindAdminByUsername("didevar_admin")?.passwordHash;
    expect(after).toBe(before);
    expect(devListSecurityEvents().some((e) => e.event === "password_rehashed")).toBe(false);
  });
});

describe("admin first-run setup (password-only)", () => {
  async function bootAndLogin() {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
    const login = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    const principal = await validateAdminSession(login.token);
    if (!principal) throw new Error("expected a principal");
    return { adminId: principal.adminId, token: login.token };
  }

  it("complete rotates the password, revokes sessions, and needs no TOTP", async () => {
    const { adminId, token } = await bootAndLogin();

    await completeAdminSetup(adminId, { newPassword: "a-new-strong-password" });

    // Every pre-existing session is dead after setup.
    expect(await validateAdminSession(token)).toBeNull();

    // Password alone now authenticates — no TOTP / Google Authenticator.
    const relogin = await loginAdmin({
      username: "didevar_admin",
      password: "a-new-strong-password",
    });
    expect(relogin.requiresSetup).toBe(false);
    expect((await validateAdminSession(relogin.token))?.mustChangePassword).toBe(false);
  });

  it("rejects a too-short new password during setup", async () => {
    const { adminId } = await bootAndLogin();
    await expect(
      completeAdminSetup(adminId, { newPassword: "short" }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("refuses to complete setup twice", async () => {
    const { adminId } = await bootAndLogin();
    await completeAdminSetup(adminId, { newPassword: "a-new-strong-password" });
    await expect(
      completeAdminSetup(adminId, { newPassword: "another-strong-password" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("logout revokes the session", async () => {
    const { token } = await bootAndLogin();
    await logoutAdmin(token);
    expect(await validateAdminSession(token)).toBeNull();
  });
});

// ── Password-only login (owner directive 2026-12-16) ────────────────────────

describe("password-only login (no MFA)", () => {
  async function enrolledAdmin() {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
    const login = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    const principal = await validateAdminSession(login.token);
    if (!principal) throw new Error("expected a principal");
    await completeAdminSetup(principal.adminId, { newPassword: "a-new-strong-password" });
    return { adminId: principal.adminId };
  }

  it("username + password alone authenticates after setup", async () => {
    await enrolledAdmin();
    const result = await loginAdmin({
      username: "didevar_admin",
      password: "a-new-strong-password",
    });
    expect(result.requiresSetup).toBe(false);
    expect(result.token).toBeTruthy();
  });

  it("a legacy mfaEnabled flag does not block password-only login", async () => {
    const { adminId } = await enrolledAdmin();
    // Simulate an account that still carries the old MFA flag/secret.
    await updateAdminCredential(adminId, {
      mfaEnabled: true,
      totpSecret: generateTotpSecret(),
    });
    const result = await loginAdmin({
      username: "didevar_admin",
      password: "a-new-strong-password",
    });
    expect(result.token).toBeTruthy();
  });

  it("a wrong password is rejected with the credentials message", async () => {
    await enrolledAdmin();
    await expect(
      loginAdmin({ username: "didevar_admin", password: "wrong-password" }),
    ).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      message: "نام کاربری یا رمز عبور درست نیست",
    });
  });

  it("totpVerifyStep returns the matching step, null for a wrong code", () => {
    const secret = generateTotpSecret();
    const now = Date.now();
    const code = totpCode(secret, now);
    const step = totpVerifyStep(secret, code, { timestampMs: now });
    expect(step).not.toBeNull();
    expect(totpVerifyStep(secret, "000000", { timestampMs: now })).toBeNull();
    expect(totpVerifyStep(secret, "abc", { timestampMs: now })).toBeNull();
  });

  it("recordTotpStep rejects a step that is not strictly greater", async () => {
    const { adminId } = await enrolledAdmin();
    expect(await recordTotpStep(adminId, 100)).toBe(true);
    expect(await recordTotpStep(adminId, 100)).toBe(false); // equal → replay
    expect(await recordTotpStep(adminId, 99)).toBe(false); // older → replay
    expect(await recordTotpStep(adminId, 101)).toBe(true); // newer → accepted
  });
});

// ── Recovery code primitives (retained, not wired into login) ───────────────

describe("recovery codes (retained primitives)", () => {
  async function enrolledAdmin() {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
    const login = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    const principal = await validateAdminSession(login.token);
    if (!principal) throw new Error("expected a principal");
    await completeAdminSetup(principal.adminId, { newPassword: "a-new-strong-password" });
    return { adminId: principal.adminId };
  }

  it("generates 10 unique codes and stores only hashes", async () => {
    const { adminId } = await enrolledAdmin();
    const { codes } = await generateRecoveryCodes(adminId);
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^PC-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(await remainingRecoveryCodes(adminId)).toBe(10);
  });

  it("a recovery code is single-use and revokes existing sessions", async () => {
    const { adminId } = await enrolledAdmin();
    const { codes } = await generateRecoveryCodes(adminId);
    const normal = await loginAdmin({
      username: "didevar_admin",
      password: "a-new-strong-password",
    });
    expect(await validateAdminSession(normal.token)).not.toBeNull();

    expect(await useRecoveryCode(adminId, codes[0]!)).toBe(true);
    expect(await remainingRecoveryCodes(adminId)).toBe(9);
    expect(await validateAdminSession(normal.token)).toBeNull();
    expect(await useRecoveryCode(adminId, codes[0]!)).toBe(false);
  });

  it("regenerating replaces the old set", async () => {
    const { adminId } = await enrolledAdmin();
    const first = await generateRecoveryCodes(adminId);
    const second = await generateRecoveryCodes(adminId);
    expect(await remainingRecoveryCodes(adminId)).toBe(10);
    expect(await useRecoveryCode(adminId, first.codes[0]!)).toBe(false);
    expect(await useRecoveryCode(adminId, second.codes[0]!)).toBe(true);
  });
});

// ── Login throttle + lockout (SEC-H3 / S05) ─────────────────────────────────

describe("login throttle (SEC-H3)", () => {
  it("allows attempts below the threshold", () => {
    let state = null;
    for (let i = 0; i < MAX_FAILURES - 1; i++) {
      state = recordFailure(state, 1000 + i);
      expect(evaluateThrottle(state, 1000 + i).allowed).toBe(true);
    }
  });

  it("locks on the threshold failure and reports retryAfterMs", () => {
    let state = null;
    const now = 10_000;
    for (let i = 0; i < MAX_FAILURES; i++) state = recordFailure(state, now + i);
    const decision = evaluateThrottle(state, now + MAX_FAILURES);
    expect(decision.allowed).toBe(false);
    expect(decision.retryAfterMs).toBeGreaterThan(0);
    expect(decision.retryAfterMs).toBeLessThanOrEqual(BASE_LOCK_MS);
  });

  it("doubles the lock for each failure beyond the threshold, capped", () => {
    let state = null;
    const now = 0;
    for (let i = 0; i < MAX_FAILURES; i++) state = recordFailure(state, now);
    const firstLock = state!.lockedUntil! - now;
    expect(firstLock).toBe(BASE_LOCK_MS);

    state = recordFailure(state, now);
    expect(state!.lockedUntil! - now).toBe(BASE_LOCK_MS * 2);

    // Push far past the cap.
    for (let i = 0; i < 20; i++) state = recordFailure(state, now);
    expect(state!.lockedUntil! - now).toBe(MAX_LOCK_MS);
  });

  it("prunes failures outside the window", () => {
    let state = null;
    for (let i = 0; i < MAX_FAILURES - 1; i++) state = recordFailure(state, i);
    // A failure far in the future prunes the old ones, so no lock trips.
    state = recordFailure(state, WINDOW_MS + 1000);
    expect(state!.failures).toHaveLength(1);
    expect(state!.lockedUntil).toBeNull();
  });

  it("a success clears the bucket", () => {
    const cleared = recordSuccess();
    expect(cleared.failures).toHaveLength(0);
    expect(cleared.lockedUntil).toBeNull();
    expect(evaluateThrottle(cleared, 0).allowed).toBe(true);
  });

  it("locks the account after repeated wrong passwords, then rejects even the right one", async () => {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
    for (let i = 0; i < MAX_FAILURES; i++) {
      await expect(
        loginAdmin({ username: "didevar_admin", password: "wrong-password" }),
      ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    }
    // Now locked: even the correct password is refused with RATE_LIMITED.
    await expect(
      loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("a successful login clears the failure counter", async () => {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
    for (let i = 0; i < MAX_FAILURES - 1; i++) {
      await expect(
        loginAdmin({ username: "didevar_admin", password: "wrong-password" }),
      ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    }
    // The correct password still works (below threshold) and resets the bucket.
    const ok = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    expect(ok.token).toBeTruthy();
    // After the reset, a fresh run of failures starts from zero again.
    for (let i = 0; i < MAX_FAILURES - 1; i++) {
      await expect(
        loginAdmin({ username: "didevar_admin", password: "wrong-password" }),
      ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    }
  });
});

// ── Session TTL (SEC-H4 / S06) ──────────────────────────────────────────────

describe("admin session TTL (SEC-H4)", () => {
  it("uses an 8h absolute and 15m idle window", () => {
    expect(ADMIN_SESSION_TTL_MS).toBe(8 * 60 * 60 * 1000);
    expect(ADMIN_IDLE_TTL_MS).toBe(15 * 60 * 1000);
  });

  it("rejects a session idle beyond the idle window", async () => {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
    const login = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    expect(await validateAdminSession(login.token)).not.toBeNull();

    // Simulate 16 minutes of inactivity.
    const session = devFindAdminSession(sha256(login.token))!;
    session.lastSeenAt = Date.now() - (ADMIN_IDLE_TTL_MS + 60_000);
    expect(await validateAdminSession(login.token)).toBeNull();
  });

  it("rejects a session past its absolute expiry", async () => {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
    const login = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });

    const session = devFindAdminSession(sha256(login.token))!;
    session.expiresAt = Date.now() - 1000;
    expect(await validateAdminSession(login.token)).toBeNull();
  });
});

/**
 * Full authentication lifecycle (owner directive 2026-12-15).
 *
 * These cover the end-to-end contract the admin panel depends on: a correct
 * password alone yields a fully authenticated session (no MFA — owner
 * directive 2026-12-16), that session survives repeated validation (page
 * refresh / navigation), and logout invalidates it. They also pin the
 * distinction between a REJECTED login and a MISSING session — the two used to
 * share one message, which is what made the 2026-12-15 lockout look like a
 * dropped session instead of bad credentials.
 */
describe("admin authentication lifecycle", () => {
  async function enrolled() {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
    const login = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    const principal = await validateAdminSession(login.token);
    if (!principal) throw new Error("expected a principal");
    await completeAdminSetup(principal.adminId, { newPassword: "a-new-strong-password" });
    return { adminId: principal.adminId };
  }

  it("correct password alone yields a fully authenticated session", async () => {
    await enrolled();
    const result = await loginAdmin({
      username: "didevar_admin",
      password: "a-new-strong-password",
    });
    expect(result.requiresSetup).toBe(false);
    const principal = await validateAdminSession(result.token);
    expect(principal).toMatchObject({ username: "didevar_admin", roles: ["super_admin"] });
  });

  it("a rejected login reports invalid credentials, not a missing session", async () => {
    await enrolled();
    // Wrong password: the message must name the credentials, not "log in first".
    await expect(
      loginAdmin({ username: "didevar_admin", password: "wrong-password" }),
    ).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      message: "نام کاربری یا رمز عبور درست نیست",
    });
  });

  it("the session survives repeated validation (refresh / navigation)", async () => {
    await enrolled();
    const result = await loginAdmin({
      username: "didevar_admin",
      password: "a-new-strong-password",
    });
    // Validate several times, as a browser would on each page load.
    for (let i = 0; i < 5; i++) {
      expect(await validateAdminSession(result.token)).not.toBeNull();
    }
  });

  it("logout invalidates the session and it cannot be reused", async () => {
    await enrolled();
    const result = await loginAdmin({
      username: "didevar_admin",
      password: "a-new-strong-password",
    });
    expect(await validateAdminSession(result.token)).not.toBeNull();
    await logoutAdmin(result.token);
    expect(await validateAdminSession(result.token)).toBeNull();
  });

  it("a partially set-up account (mustChangePassword) still requires setup", async () => {
    process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD = BOOTSTRAP_SECRET;
    await bootstrapAdmin();
    const result = await loginAdmin({ username: "didevar_admin", password: BOOTSTRAP_SECRET });
    expect(result.requiresSetup).toBe(true);
    const principal = await validateAdminSession(result.token);
    expect(principal?.mustChangePassword).toBe(true);
  });
});
