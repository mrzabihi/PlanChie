import { AppError, Errors } from "@planchie/shared";
import {
  hashPassword,
  MIN_PASSWORD_LENGTH,
  needsPasswordRehash,
  verifyPassword,
} from "./password";
import { isAdminDevMode } from "./dev-store";
import { logAdminSecurityEvent } from "./security-event";
import {
  createAdminSession,
  revokeAdminSession,
  revokeAllAdminSessions,
  validateAdminSession,
  type CreatedAdminSession,
} from "./session.usecase";
import {
  createAdminAccount,
  findAdminById,
  findAdminByUsername,
  updateAdminCredential,
} from "./repository";
import { checkLoginAllowed, recordLoginFailure, recordLoginSuccess } from "./throttle";

/**
 * Admin bootstrap + login + first-run setup (Admin Control Center, Phase 1).
 *
 * - Bootstrap is idempotent: re-running never duplicates the account, and the
 *   password comes ONLY from `PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD` (never code).
 * - First login forces a password change before any other admin surface is
 *   reachable.
 * - Login is username + password only (owner directive 2026-12-16: no MFA /
 *   Google Authenticator on the admin panel).
 * - Login is timing-equalized (unknown username still runs a full Argon2id).
 * - Legacy scrypt hashes are upgraded to Argon2id on the next successful login.
 */

export const BOOTSTRAP_USERNAME = "Didevar_admin";

/**
 * Unique-name canonicalization (standing engineering standard): NFKC normalize,
 * trim, lowercase, collapse interior whitespace. Usernames are matched on the
 * canonical form only.
 */
export function canonicalizeUsername(raw: string): string {
  return raw.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

// A valid-format Argon2id hash of a random string, used so that a login attempt
// against an unknown username still performs a full Argon2id verify (no timing
// oracle). The plaintext is discarded and never stored.
const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$/tpqMVvFja/YHFkbmxn+Vg$QtZFtpFQIFn8xk4jtqmtYPmtaam8EJYlK1z0/IAbnIE";

export interface BootstrapResult {
  created: boolean;
  username: string;
  reason?: "already_exists" | "bootstrap_secret_missing";
}

export async function bootstrapAdmin(): Promise<BootstrapResult> {
  const username = canonicalizeUsername(BOOTSTRAP_USERNAME);

  // Validate the configured secret BEFORE touching storage, so a misconfigured
  // deployment fails with a clear config error rather than a raw DB error.
  const secret = process.env.PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD ?? "";
  if (!secret) {
    // Fail closed in production (and any non-dev run): the admin panel must not
    // ship an open door. In dev mode, report the missing secret so the login
    // page can show an honest "not configured" state.
    if (process.env.NODE_ENV === "production" || !isAdminDevMode()) {
      throw new AppError(
        "INTERNAL",
        "حساب ادمین اولیه پیکربندی نشده است؛ PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD را تنظیم کن",
      );
    }
    return { created: false, username, reason: "bootstrap_secret_missing" };
  }

  // The 15-char floor is an ASVS 2.1.1 production control for the bootstrap
  // credential. In local dev mode the store is in-memory/persisted and the
  // bootstrap secret is a throwaway convenience, so a short value must not lock
  // the operator out of their own machine. Production (isAdminDevMode() false)
  // keeps the floor.
  if (!isAdminDevMode() && secret.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(
      "VALIDATION_FAILED",
      `رمز اولیه باید حداقل ${MIN_PASSWORD_LENGTH} نویسه باشد`,
    );
  }

  const existing = await findAdminByUsername(username);
  if (existing) return { created: false, username, reason: "already_exists" };

  const passwordHash = await hashPassword(secret);
  const account = await createAdminAccount({
    username,
    passwordHash,
    mustChangePassword: true,
    mfaEnabled: false,
    roles: ["super_admin"],
  });

  await logAdminSecurityEvent({
    adminId: account.id,
    event: "bootstrap_created",
    severity: "warning",
    meta: { username },
  });

  return { created: true, username };
}

export interface AdminLoginInput {
  username: string;
  password: string;
  userAgent?: string | null;
  ipHash?: string | null;
}

export interface AdminLoginResult extends CreatedAdminSession {
  requiresSetup: boolean;
  username: string;
}

export async function loginAdmin(input: AdminLoginInput): Promise<AdminLoginResult> {
  const canonical = canonicalizeUsername(input.username);
  // Owner convenience (2026-12-16): the owner refers to the bootstrap account
  // as "Didevar"; accept that short form as an alias for the canonical
  // `didevar_admin` account. No other alias is accepted.
  const username = canonical === "didevar" ? "didevar_admin" : canonical;

  // SEC-H3: refuse before touching the password hash when either bucket is
  // locked. This also stops timing/CPU abuse from repeated scrypt runs.
  const gate = await checkLoginAllowed(username, input.ipHash ?? null);
  if (!gate.allowed) {
    await logAdminSecurityEvent({
      adminId: null,
      event: "login_locked",
      severity: "critical",
      ipHash: input.ipHash ?? null,
      meta: { username, retryAfterMs: gate.retryAfterMs },
    });
    throw Errors.rateLimited();
  }

  const account = await findAdminByUsername(username);
  const hash = account ? account.passwordHash : DUMMY_PASSWORD_HASH;
  const passwordOk = await verifyPassword(input.password, hash);

  if (!account || account.status !== "active" || !passwordOk) {
    await recordLoginFailure(username, input.ipHash ?? null);
    await logAdminSecurityEvent({
      adminId: account?.id ?? null,
      event: "login_failed",
      severity: "warning",
      ipHash: input.ipHash ?? null,
      meta: { username },
    });
    throw Errors.invalidCredentials();
  }

  // Owner directive 2026-12-16: admin sign-in is username + password only.
  // No TOTP / Google Authenticator / recovery-code step is performed here.

  // P0-4: upgrade a legacy scrypt hash (or an Argon2id hash below the current
  // policy) to the current Argon2id parameters on the next successful login.
  // Best-effort: a failed upgrade must never block a valid sign-in.
  if (needsPasswordRehash(account.passwordHash)) {
    try {
      const upgraded = await hashPassword(input.password);
      await updateAdminCredential(account.id, { passwordHash: upgraded });
      await logAdminSecurityEvent({
        adminId: account.id,
        event: "password_rehashed",
        severity: "info",
        ipHash: input.ipHash ?? null,
        meta: { username },
      });
    } catch {
      // Keep the existing hash; the next login retries the upgrade.
    }
  }

  // SEC-H3: a fully successful login clears the username bucket.
  await recordLoginSuccess(username);

  const { token, expiresAt } = await createAdminSession(account.id, {
    userAgent: input.userAgent,
    ipHash: input.ipHash,
  });

  await logAdminSecurityEvent({
    adminId: account.id,
    event: account.mustChangePassword ? "setup_required" : "login_success",
    severity: "info",
    ipHash: input.ipHash ?? null,
    meta: { username },
  });

  return { requiresSetup: account.mustChangePassword, token, expiresAt, username: account.username };
}

export interface CompleteAdminSetupInput {
  newPassword: string;
}

/**
 * First-run setup: replace the bootstrap password. Password-only by owner
 * directive 2026-12-16 — no TOTP enrollment, no Google Authenticator.
 */
export async function completeAdminSetup(
  adminId: string,
  input: CompleteAdminSetupInput,
): Promise<void> {
  const account = await findAdminById(adminId);
  if (!account) throw Errors.notFound("حساب ادمین");
  if (!account.mustChangePassword) {
    throw Errors.conflict("راه‌اندازی اولیه پیش از این انجام شده است");
  }

  if (input.newPassword.length < MIN_PASSWORD_LENGTH) {
    throw Errors.validation({ password: `رمز عبور باید حداقل ${MIN_PASSWORD_LENGTH} نویسه باشد` });
  }

  const passwordHash = await hashPassword(input.newPassword);
  await updateAdminCredential(account.id, {
    passwordHash,
    totpSecret: null,
    mustChangePassword: false,
    mfaEnabled: false,
  });

  // Rotation on credential/privilege change: every existing session dies and
  // the admin must sign in again with the new password.
  await revokeAllAdminSessions(account.id);
  await logAdminSecurityEvent({ adminId: account.id, event: "password_changed", severity: "info" });
}

export async function logoutAdmin(token: string): Promise<void> {
  const principal = await validateAdminSession(token);
  await revokeAdminSession(token);
  if (principal) {
    await logAdminSecurityEvent({ adminId: principal.adminId, event: "logout", severity: "info" });
  }
}
