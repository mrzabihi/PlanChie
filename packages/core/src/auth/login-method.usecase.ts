/**
 * ST05 — secure login-method change.
 *
 * Changing the identifier a user signs in with (phone or email) is a
 * security-sensitive action. Three server-side guarantees:
 *
 *  1. **Fresh identity proof** — the caller must present a valid fresh-auth
 *     token for the CURRENT account (issued by /api/account/reauth after an
 *     OTP to the current identifier). A long-lived session alone is not enough.
 *  2. **Destination confirmation** — the NEW identifier must be confirmed with
 *     a single-use OTP challenge bound to that destination. Nothing is mutated
 *     until both proofs pass.
 *  3. **Single-use codes** — a consumed challenge can never be replayed, and a
 *     wrong code increments the attempt counter (max 5).
 *
 * On success the identifier is rebound, the previous identifier hash is kept
 * for audit, and a security alert is recorded for the account (in-app always;
 * external channels gated by the user's notification preferences).
 */
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, otpChallenge, user } from "@planchie/db";
import { AppError, Errors } from "@planchie/shared";
import { assertNoDevAuthInProduction } from "../dev-mode";
import { createNotification } from "../notification/notification.usecase";
import { generateOtp, hmac, hmacOtp, safeEqualHex } from "./crypto";
import {
  devConsumeChallenge,
  devCreateChallenge,
  devFindChallenge,
  devFindUserByIdentifier,
  devGetUser,
  devIncrementAttempts,
  devOtpCode,
  devOtpCodes,
  devRebindUserIdentifier,
  isDevAuthMode,
  rateLimitAllow,
} from "./dev-store";
import { getEmailAdapter } from "./email-adapter";
import {
  channelForIdentifier,
  loginMethodChangedDedupeKey,
  maskLoginIdentifier,
  normalizeLoginIdentifier,
} from "./login-method";
import { verifyReauthToken } from "./reauth.usecase";
import { getSmsAdapter } from "./sms-adapter";

const OTP_TTL_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const CHANGE_RATE_LIMIT = 5;
const CHANGE_RATE_WINDOW_MS = 10 * 60 * 1000;

export const requestLoginMethodChangeInput = z.object({
  newIdentifier: z.string().trim().min(3).max(254),
  freshAuthProof: z.string().nullable().optional(),
});

export const confirmLoginMethodChangeInput = z.object({
  newIdentifier: z.string().trim().min(3).max(254),
  otp: z.string().trim().length(6),
  freshAuthProof: z.string().nullable().optional(),
});

export interface RequestLoginMethodChangeResult {
  ok: true;
  channel: "sms" | "email";
  /** Masked destination, safe to show back to the caller. */
  maskedDestination: string;
}

export interface ConfirmLoginMethodChangeResult {
  ok: true;
  /** Masked new identifier. */
  maskedIdentifier: string;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

function requireFreshProof(userId: string, proof: string | null | undefined): void {
  if (!verifyReauthToken(proof ?? null, userId)) {
    throw Errors.forbidden("برای تغییر راه ورود باید هویتت را دوباره تأیید کنی");
  }
}

function parseNewIdentifier(raw: string) {
  const normalized = normalizeLoginIdentifier(raw);
  if (!normalized) {
    throw Errors.invalid("شماره موبایل یا ایمیل جدید معتبر نیست");
  }
  return normalized;
}

/** True when the new identifier is already the account's current identifier. */
async function isSameAsCurrent(
  userId: string,
  canonical: string,
  newHash: string,
): Promise<boolean> {
  if (isDevAuthMode()) {
    const u = devGetUser(userId);
    if (!u) return false;
    // The dev store keeps the identifier hash in `email` for email accounts.
    if (u.phoneHash && u.phoneHash === newHash) return true;
    if (u.email && (u.email === newHash || u.email.toLowerCase() === canonical)) return true;
    return false;
  }
  // Production / DB path: compare against the stored identifier columns.
  const [current] = await db
    .select({ email: user.email, phoneHash: user.phoneHash })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!current) return false;
  if (current.phoneHash && current.phoneHash === newHash) return true;
  if (current.email && current.email.toLowerCase() === canonical) return true;
  return false;
}

/**
 * Step 1 — verify the fresh proof and send a confirmation code to the NEW
 * destination. No account state changes here.
 */
export async function requestLoginMethodChange(
  userId: string,
  rawInput: unknown,
): Promise<RequestLoginMethodChangeResult> {
  assertNoDevAuthInProduction();

  const parsed = requestLoginMethodChangeInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { newIdentifier, freshAuthProof } = parsed.data;

  requireFreshProof(userId, freshAuthProof);

  const normalized = parseNewIdentifier(newIdentifier);
  const newHash = hmac(normalized.canonical);
  const channel = channelForIdentifier(normalized.kind);

  if (await isSameAsCurrent(userId, normalized.canonical, newHash)) {
    throw Errors.invalid("راه ورود جدید با راه ورود فعلی یکی است");
  }

  if (!rateLimitAllow(`login-change:${userId}`, CHANGE_RATE_LIMIT, CHANGE_RATE_WINDOW_MS)) {
    throw Errors.rateLimited();
  }

  // Uniqueness: the destination must not already belong to another account.
  if (isDevAuthMode()) {
    const taken = devFindUserByIdentifier(newHash);
    if (taken && taken.id !== userId) {
      throw Errors.conflict("این شماره یا ایمیل قبلاً برای حساب دیگری ثبت شده است");
    }
    const code = devOtpCode();
    if (!code) {
      throw new AppError(
        "INTERNAL",
        "حالت توسعه فعال است اما کد توسعه تنظیم نشده؛ تنظیمات محیط را بررسی کن",
      );
    }
    devCreateChallenge({
      identifierHash: newHash,
      channel,
      otpHash: hmacOtp(code, newHash),
    });
    return {
      ok: true,
      channel,
      maskedDestination: maskLoginIdentifier(normalized),
    };
  }

  // Production / DB path.
  const takenWhere =
    normalized.kind === "email"
      ? eq(user.email, normalized.canonical)
      : eq(user.phoneHash, newHash);
  const [taken] = await db.select({ id: user.id }).from(user).where(takenWhere).limit(1);
  if (taken && taken.id !== userId) {
    throw Errors.conflict("این شماره یا ایمیل قبلاً برای حساب دیگری ثبت شده است");
  }

  const otp = generateOtp();
  await db.insert(otpChallenge).values({
    identifierHash: newHash,
    channel,
    otpHash: hmacOtp(otp, newHash),
    maxAttempts: MAX_ATTEMPTS,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  if (channel === "sms") {
    await getSmsAdapter().send({ to: normalized.canonical, code: otp });
  } else {
    await getEmailAdapter().send({ to: normalized.canonical, code: otp });
  }

  return {
    ok: true,
    channel,
    maskedDestination: maskLoginIdentifier(normalized),
  };
}

/**
 * Step 2 — verify the confirmation code for the NEW destination, rebind the
 * identifier, and record the security alert. The code is consumed exactly once.
 */
export async function confirmLoginMethodChange(
  userId: string,
  rawInput: unknown,
): Promise<ConfirmLoginMethodChangeResult> {
  assertNoDevAuthInProduction();

  const parsed = confirmLoginMethodChangeInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { newIdentifier, otp, freshAuthProof } = parsed.data;

  requireFreshProof(userId, freshAuthProof);

  const normalized = parseNewIdentifier(newIdentifier);
  const newHash = hmac(normalized.canonical);
  const isEmail = normalized.kind === "email";

  if (await isSameAsCurrent(userId, normalized.canonical, newHash)) {
    throw Errors.invalid("راه ورود جدید با راه ورود فعلی یکی است");
  }

  // ── Verify the destination OTP (single-use) ─────────────────────────
  if (isDevAuthMode()) {
    const challenge = devFindChallenge(newHash);
    if (!challenge) throw Errors.invalid("کد منقضی شده یا وجود ندارد");
    if (challenge.attempts >= challenge.maxAttempts) throw Errors.rateLimited();
    if (!devOtpCodes().includes(otp)) {
      devIncrementAttempts(challenge.id);
      throw Errors.invalid("کد نادرست است");
    }
    devConsumeChallenge(challenge.id);

    const taken = devFindUserByIdentifier(newHash);
    if (taken && taken.id !== userId) {
      throw Errors.conflict("این شماره یا ایمیل قبلاً برای حساب دیگری ثبت شده است");
    }
    const previousEmail = devGetUser(userId)?.email ?? null;
    const rebound = devRebindUserIdentifier(userId, { identifierHash: newHash, isEmail });
    if (!rebound) throw Errors.forbidden();

    await emitSecurityAlert(userId, normalized);
    await notifyPreviousIdentifier(previousEmail, normalized);
    return { ok: true, maskedIdentifier: maskLoginIdentifier(normalized) };
  }

  // Production / DB path.
  const expected = hmacOtp(otp, newHash);
  const [challenge] = await db
    .select()
    .from(otpChallenge)
    .where(
      and(
        eq(otpChallenge.identifierHash, newHash),
        isNull(otpChallenge.consumedAt),
        gt(otpChallenge.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(otpChallenge.createdAt))
    .limit(1);

  if (!challenge) throw Errors.invalid("کد منقضی شده یا وجود ندارد");
  if (challenge.attempts >= challenge.maxAttempts) throw Errors.rateLimited();
  if (!safeEqualHex(challenge.otpHash, expected)) {
    await db
      .update(otpChallenge)
      .set({ attempts: challenge.attempts + 1 })
      .where(eq(otpChallenge.id, challenge.id));
    throw Errors.invalid("کد نادرست است");
  }

  // Uniqueness BEFORE consuming the code: if the destination was claimed by
  // another account between request and confirm, the user keeps the code and
  // can retry with a different destination instead of being forced to re-request.
  const takenWhere = isEmail ? eq(user.email, normalized.canonical) : eq(user.phoneHash, newHash);
  const [taken] = await db.select({ id: user.id }).from(user).where(takenWhere).limit(1);
  if (taken && taken.id !== userId) {
    throw Errors.conflict("این شماره یا ایمیل قبلاً برای حساب دیگری ثبت شده است");
  }

  // Atomic single-use consume: only the request that flips consumed_at from
  // NULL wins. A concurrent confirm that read the same challenge gets zero
  // rows back and is rejected — the code can never be used twice.
  const consumed = await db
    .update(otpChallenge)
    .set({ consumedAt: new Date() })
    .where(and(eq(otpChallenge.id, challenge.id), isNull(otpChallenge.consumedAt)))
    .returning({ id: otpChallenge.id });
  if (consumed.length === 0) {
    throw Errors.invalid("کد منقضی شده یا وجود ندارد");
  }

  const [current] = await db
    .select({ email: user.email, phoneHash: user.phoneHash })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!current) throw Errors.forbidden();
  const previousHash =
    current.phoneHash ?? (current.email ? hmac(current.email.toLowerCase()) : null);
  // ST05 — the previous authorized path. Only the previous EMAIL is available
  // in plaintext (phone is stored hash-only), so the old address is the one
  // that can receive a "your login method changed" alert after the rebind.
  const previousEmail = current.email;

  try {
    await db
      .update(user)
      .set(
        isEmail
          ? {
              email: normalized.canonical,
              phoneHash: null,
              previousIdentifierHash: previousHash,
              identifierChangedAt: new Date(),
            }
          : {
              phoneHash: newHash,
              email: null,
              previousIdentifierHash: previousHash,
              identifierChangedAt: new Date(),
            },
      )
      .where(eq(user.id, userId));
  } catch (err) {
    // A concurrent account claimed the destination between the uniqueness
    // check and this UPDATE → unique violation (23505). Surface a clean 409
    // instead of a 500.
    if (isUniqueViolation(err)) {
      throw Errors.conflict("این شماره یا ایمیل قبلاً برای حساب دیگری ثبت شده است");
    }
    throw err;
  }

  await emitSecurityAlert(userId, normalized);
  await notifyPreviousIdentifier(previousEmail, normalized);
  return { ok: true, maskedIdentifier: maskLoginIdentifier(normalized) };
}

/**
 * ST05 — best-effort security alert to the PREVIOUS authorized path (the old
 * email address, the only previous identifier available in plaintext). The
 * account's own inbox alert is recorded by `emitSecurityAlert`; this reaches
 * the person who used to control the old address so they can react if the
 * change was not theirs. A missing provider must never fail the change, so
 * errors are swallowed (the in-app alert is the guaranteed record).
 */
async function notifyPreviousIdentifier(
  previousEmail: string | null,
  newIdentifier: ReturnType<typeof parseNewIdentifier>,
): Promise<void> {
  // The dev store keeps the identifier HASH in `email` for email accounts, so
  // only a real address (contains "@") is a deliverable destination.
  if (!previousEmail || !previousEmail.includes("@")) return;
  const masked = maskLoginIdentifier(newIdentifier);
  try {
    await getEmailAdapter().send({
      to: previousEmail,
      code: "",
      subject: "راه ورود حسابت تغییر کرد",
      text: `راه ورود حسابت به ${masked} تغییر کرد؛ اگر این کار را تو انجام ندادی، همین حالا نشست‌های فعال را لغو کن و با پشتیبانی تماس بگیر`,
    });
  } catch {
    // Provider unconfigured / transient failure — the in-app alert still exists.
  }
}

/**
 * Record the security alert for the account. In-app copy is always recorded;
 * external channels are gated by the user's notification preferences (ST03).
 * The alert never contains the raw identifier.
 *
 * Both the dev store and the production DB path live in `createNotification`,
 * so the preference gating (muted category / disabled channel / quiet hours →
 * delivery row `skipped`) is identical in both modes.
 */
async function emitSecurityAlert(
  userId: string,
  newIdentifier: ReturnType<typeof parseNewIdentifier>,
): Promise<void> {
  const now = Date.now();
  const masked = maskLoginIdentifier(newIdentifier);
  const title = "راه ورود حسابت تغییر کرد";
  const body = `راه ورود حسابت به ${masked} تغییر کرد؛ اگر این کار را تو انجام ندادی، همین حالا نشست‌های فعال را لغو کن و با پشتیبانی تماس بگیر`;
  const dedupeKey = loginMethodChangedDedupeKey(userId, now);

  await createNotification({
    userId,
    kind: "system",
    title,
    body,
    href: "/settings",
    dedupeKey,
    channels: ["in_app", "sms", "email"],
  });
}
