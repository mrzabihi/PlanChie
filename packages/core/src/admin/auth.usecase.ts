import { AppError, Errors } from "@planchie/shared";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "./password";
import { generateTotpSecret, totpProvisioningUri, totpVerify, totpVerifyStep } from "./totp";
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
  recordTotpStep,
  updateAdminCredential,
} from "./repository";
import { useRecoveryCode } from "./recovery.usecase";
import { checkLoginAllowed, recordLoginFailure, recordLoginSuccess } from "./throttle";

/**
 * Admin bootstrap + login + first-run setup (Admin Control Center, Phase 1).
 *
 * - Bootstrap is idempotent: re-running never duplicates the account, and the
 *   password comes ONLY from `PLANCHIE_ADMIN_BOOTSTRAP_PASSWORD` (never code).
 * - First login forces a password change + TOTP enrollment before any other
 *   admin surface is reachable.
 * - Login is timing-equalized (unknown username still runs a full scrypt).
 */

export const BOOTSTRAP_USERNAME = "Didevar_admin";
export const TOTP_ISSUER = "PlanChie";

/**
 * Unique-name canonicalization (standing engineering standard): NFKC normalize,
 * trim, lowercase, collapse interior whitespace. Usernames are matched on the
 * canonical form only.
 */
export function canonicalizeUsername(raw: string): string {
  return raw.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

// A valid-format scrypt hash of a random string, used so that a login attempt
// against an unknown username still performs a full scrypt (no timing oracle).
const DUMMY_PASSWORD_HASH =
  "scrypt$16384$8$1$00000000000000000000000000000000$0000000000000000000000000000000000000000000000000000000000000000";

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
  totp?: string;
  /** A single-use recovery code, used instead of TOTP when the device is lost. */
  recoveryCode?: string;
  userAgent?: string | null;
  ipHash?: string | null;
}

export interface AdminLoginResult extends CreatedAdminSession {
  requiresSetup: boolean;
  username: string;
}

export async function loginAdmin(input: AdminLoginInput): Promise<AdminLoginResult> {
  const username = canonicalizeUsername(input.username);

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

  if (account.mfaEnabled) {
    // A recovery code (SEC-H2) is an alternative to TOTP when the device is lost.
    if (input.recoveryCode) {
      const ok = await useRecoveryCode(account.id, input.recoveryCode);
      if (!ok) {
        await logAdminSecurityEvent({
          adminId: account.id,
          event: "login_failed",
          severity: "warning",
          ipHash: input.ipHash ?? null,
          meta: { username, reason: "recovery_code" },
        });
        throw Errors.invalidCredentials();
      }
    } else {
      const secret = account.totpSecret;
      const step = input.totp && secret ? totpVerifyStep(secret, input.totp) : null;
      if (step === null) {
        await logAdminSecurityEvent({
          adminId: account.id,
          event: "login_failed",
          severity: "warning",
          ipHash: input.ipHash ?? null,
          meta: { username, reason: "totp" },
        });
        throw Errors.invalidCredentials();
      }
      // Replay protection (SEC-H1): atomically advance the accepted step. A code
      // whose step is ≤ the stored value is a replay and is rejected.
      const accepted = await recordTotpStep(account.id, step);
      if (!accepted) {
        await logAdminSecurityEvent({
          adminId: account.id,
          event: "login_failed",
          severity: "critical",
          ipHash: input.ipHash ?? null,
          meta: { username, reason: "totp_replay" },
        });
        throw Errors.invalidCredentials();
      }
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

export interface BeginAdminSetupResult {
  totpSecret: string;
  otpauthUri: string;
}

export async function beginAdminSetup(adminId: string): Promise<BeginAdminSetupResult> {
  const account = await findAdminById(adminId);
  if (!account) throw Errors.notFound("حساب ادمین");
  if (!account.mustChangePassword) {
    throw Errors.conflict("راه‌اندازی اولیه پیش از این انجام شده است");
  }
  const totpSecret = generateTotpSecret();
  const otpauthUri = totpProvisioningUri({
    secret: totpSecret,
    account: account.username,
    issuer: TOTP_ISSUER,
  });
  return { totpSecret, otpauthUri };
}

export interface CompleteAdminSetupInput {
  newPassword: string;
  totpSecret: string;
  totpCode: string;
}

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
  if (!totpVerify(input.totpSecret, input.totpCode)) {
    throw Errors.validation({ totp: "کد تأیید نادرست است" });
  }

  const passwordHash = await hashPassword(input.newPassword);
  await updateAdminCredential(account.id, {
    passwordHash,
    totpSecret: input.totpSecret,
    mustChangePassword: false,
    mfaEnabled: true,
  });

  // Rotation on credential/privilege change: every existing session dies and
  // the admin must sign in again with the new password + TOTP.
  await revokeAllAdminSessions(account.id);
  await logAdminSecurityEvent({ adminId: account.id, event: "mfa_enrolled", severity: "info" });
  await logAdminSecurityEvent({ adminId: account.id, event: "password_changed", severity: "info" });
}

export async function logoutAdmin(token: string): Promise<void> {
  const principal = await validateAdminSession(token);
  await revokeAdminSession(token);
  if (principal) {
    await logAdminSecurityEvent({ adminId: principal.adminId, event: "logout", severity: "info" });
  }
}

/**
 * MFA step-up for a sensitive in-session action (e.g. renaming a user's public
 * handle). Re-verifies the acting admin's current TOTP code — with the same
 * replay protection as login — so a hijacked session alone cannot perform the
 * action. Returns `true` only when the code is valid and not replayed.
 *
 * The caller must already have authenticated the session and checked the
 * permission; this only proves the human is present.
 */
export async function verifyAdminStepUp(adminId: string, totpCode: string): Promise<boolean> {
  const account = await findAdminById(adminId);
  if (!account || account.status !== "active") return false;

  // An admin who has not enrolled MFA cannot step up; the action is refused
  // rather than silently allowed (fail-closed).
  if (!account.mfaEnabled || !account.totpSecret) return false;

  const step = totpVerifyStep(account.totpSecret, totpCode);
  if (step === null) return false;

  const accepted = await recordTotpStep(adminId, step);
  if (!accepted) {
    await logAdminSecurityEvent({
      adminId,
      event: "login_failed",
      severity: "critical",
      meta: { reason: "step_up_totp_replay" },
    });
    return false;
  }
  return true;
}
