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
import { db, notification, notificationDelivery, otpChallenge, user } from "@planchie/db";
import { AppError, Errors } from "@planchie/shared";
import { assertNoDevAuthInProduction } from "../dev-mode";
import { createNotification } from "../notification/notification.usecase";
import { devNotificationsEnabled } from "../notification/dev-store";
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
function isSameAsCurrent(
  userId: string,
  canonical: string,
  newHash: string,
): boolean {
  if (isDevAuthMode()) {
    const u = devGetUser(userId);
    if (!u) return false;
    // The dev store keeps the identifier hash in `email` for email accounts.
    if (u.phoneHash && u.phoneHash === newHash) return true;
    if (u.email && (u.email === newHash || u.email.toLowerCase() === canonical)) return true;
    return false;
  }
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

  if (isSameAsCurrent(userId, normalized.canonical, newHash)) {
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

  if (isSameAsCurrent(userId, normalized.canonical, newHash)) {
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
    const rebound = devRebindUserIdentifier(userId, { identifierHash: newHash, isEmail });
    if (!rebound) throw Errors.forbidden();

    await emitSecurityAlert(userId, normalized);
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
  await db
    .update(otpChallenge)
    .set({ consumedAt: new Date() })
    .where(eq(otpChallenge.id, challenge.id));

  const takenWhere = isEmail ? eq(user.email, normalized.canonical) : eq(user.phoneHash, newHash);
  const [taken] = await db.select({ id: user.id }).from(user).where(takenWhere).limit(1);
  if (taken && taken.id !== userId) {
    throw Errors.conflict("این شماره یا ایمیل قبلاً برای حساب دیگری ثبت شده است");
  }

  const [current] = await db
    .select({ email: user.email, phoneHash: user.phoneHash })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!current) throw Errors.forbidden();
  const previousHash =
    current.phoneHash ?? (current.email ? hmac(current.email.toLowerCase()) : null);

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

  await emitSecurityAlert(userId, normalized);
  return { ok: true, maskedIdentifier: maskLoginIdentifier(normalized) };
}

/**
 * Record the security alert for the account. In-app copy is always recorded;
 * external channels are gated by the user's notification preferences (ST03).
 * The alert never contains the raw identifier.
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

  if (devNotificationsEnabled()) {
    await createNotification({
      userId,
      kind: "system",
      title,
      body,
      href: "/settings",
      dedupeKey,
      channels: ["in_app", "sms", "email"],
    });
    return;
  }

  // Production: insert the notification + delivery rows directly. The unique
  // (user_id, dedupe_key) index makes a retry idempotent.
  const [inserted] = await db
    .insert(notification)
    .values({
      userId,
      kind: "system",
      title,
      body,
      href: "/settings",
      payload: {},
      dedupeKey,
    })
    .onConflictDoNothing()
    .returning({ id: notification.id });
  if (!inserted) return;

  await db
    .insert(notificationDelivery)
    .values([
      {
        notificationId: inserted.id,
        channel: "in_app",
        status: "sent",
        attempts: "1",
        sentAt: new Date(now),
      },
      { notificationId: inserted.id, channel: "sms", status: "pending", attempts: "0" },
      { notificationId: inserted.id, channel: "email", status: "pending", attempts: "0" },
    ])
    .onConflictDoNothing();
}
