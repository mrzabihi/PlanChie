import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, otpChallenge, user } from "@planchie/db";
import { AppError, Errors } from "@planchie/shared";
import { generateOtp, hmac, hmacOtp, safeEqualHex } from "./crypto";
import { encryptPhone } from "./phone-encryption";
import { getSmsAdapter } from "./sms-adapter";
import { assertNoDevAuthInProduction } from "../dev-mode";
import {
  devConsumeChallenge,
  devCreateChallenge,
  devCreateUser,
  devFindChallenge,
  devFindUserByIdentifier,
  devIncrementAttempts,
  devOtpCode,
  devOtpCodes,
  isDevAuthMode,
  rateLimitCheck,
} from "./dev-store";

/**
 * OTP request + verify. ADR-0003.
 * - 6 digits, 2-minute TTL, max 5 attempts.
 * - OTP never logged; identifier stored as hash only.
 * - No user enumeration: request always returns the same shape.
 *
 * Local development without a database: when `isDevAuthMode()` is true, the
 * flow runs against an in-memory store and the OTP is the fixed code from
 * `DEV_OTP_CODE` (env only). The code is NEVER returned to the client, logged,
 * or written to disk. Production always uses the database path.
 */

const OTP_TTL_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export const requestOtpInput = z.object({
  identifier: z.string().trim().min(3),
  channel: z.enum(["sms", "email"]).default("sms"),
});

export interface RequestOtpResult {
  /**
   * Always empty in the current build — the OTP is never returned to clients.
   * The dev OTP is read from env server-side only and never leaves the server.
   */
  ok?: true;
}

export async function requestOtp(rawInput: unknown): Promise<RequestOtpResult> {
  // Fail closed if a production build was started with dev-only auth flags.
  assertNoDevAuthInProduction();

  const parsed = requestOtpInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { identifier, channel } = parsed.data;

  const identifierHash = hmac(identifier);

  // Rate-limit OTP requests per identifier (e.g. max 5 per 10 minutes). This
  // throttles SMS abuse and brute-force enumeration without revealing whether
  // an account exists. SE05 — checked before any expensive work and carries a
  // visible retry-after so the client can show how long to wait.
  const otpLimit = rateLimitCheck(`otp:request:${identifierHash}`, 5, 10 * 60 * 1000);
  if (!otpLimit.allowed) {
    throw Errors.rateLimited(otpLimit.retryAfterSeconds);
  }

  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevAuthMode()) {
    const code = devOtpCode();
    if (!code) {
      // Fail closed: dev mode is on but no valid code is configured.
      throw new AppError(
        "INTERNAL",
        "حالت توسعه فعال است اما DEV_OTP_CODE تنظیم نشده. فایل .env.local را بررسی کن.",
      );
    }
    devCreateChallenge({
      identifierHash,
      channel,
      otpHash: hmacOtp(code, identifierHash),
    });
    // Simulated SMS: no code is returned or logged.
    return {};
  }

  // ── Production / DB path ────────────────────────────────────────────
  const otp = generateOtp();
  const otpHash = hmacOtp(otp, identifierHash);

  await db.insert(otpChallenge).values({
    identifierHash,
    channel,
    otpHash,
    maxAttempts: MAX_ATTEMPTS,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  // Deliver out-of-band via the SMS adapter. The OTP is never returned to the
  // client. In production with no provider configured, the adapter throws and
  // login fails closed (no fixed-code fallback).
  if (channel === "sms") {
    await getSmsAdapter().send({ to: identifier, code: otp });
  }
  return {};
}

export const verifyOtpInput = z.object({
  identifier: z.string().trim().min(3),
  otp: z.string().trim().length(6),
});

export interface VerifyOtpResult {
  userId: string;
  isNewUser: boolean;
}

export async function verifyOtp(rawInput: unknown): Promise<VerifyOtpResult> {
  assertNoDevAuthInProduction();

  const parsed = verifyOtpInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { identifier, otp } = parsed.data;

  const identifierHash = hmac(identifier);

  // ── Dev (no DB) path ────────────────────────────────────────────────
  if (isDevAuthMode()) {
    const challenge = devFindChallenge(identifierHash);
    if (!challenge) throw Errors.validation({ otp: "کد منقضی شده یا وجود ندارد." });
    if (challenge.attempts >= challenge.maxAttempts) throw Errors.rateLimited();

    // Accept any configured dev code (the fixed default `405405` plus an optional
    // `DEV_OTP_CODE` override). Compare the SUBMITTED code against the allowed
    // set — never the challenge's own hash, which was built from one of these
    // codes and would therefore match any input.
    const accepted = devOtpCodes().includes(otp);
    if (!accepted) {
      devIncrementAttempts(challenge.id);
      throw Errors.validation({ otp: "کد نادرست است" });
    }

    devConsumeChallenge(challenge.id);

    const isEmail = identifier.includes("@");
    const existing = devFindUserByIdentifier(identifierHash);
    if (existing) {
      if (existing.status === "deleted") throw Errors.forbidden();
      return { userId: existing.id, isNewUser: false };
    }
    const created = devCreateUser({
      identifierHash,
      isEmail,
      phoneEnc: isEmail ? null : encryptPhone(identifier),
    });
    return { userId: created.id, isNewUser: true };
  }

  // ── Production / DB path ────────────────────────────────────────────
  const expected = hmacOtp(otp, identifierHash);

  const [challenge] = await db
    .select()
    .from(otpChallenge)
    .where(
      and(
        eq(otpChallenge.identifierHash, identifierHash),
        isNull(otpChallenge.consumedAt),
        gt(otpChallenge.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(otpChallenge.createdAt))
    .limit(1);

  if (!challenge) throw Errors.validation({ otp: "کد منقضی شده یا وجود ندارد." });

  if (challenge.attempts >= challenge.maxAttempts) {
    throw Errors.rateLimited();
  }

  if (!safeEqualHex(challenge.otpHash, expected)) {
    await db
      .update(otpChallenge)
      .set({ attempts: challenge.attempts + 1 })
      .where(eq(otpChallenge.id, challenge.id));
    throw Errors.validation({ otp: "کد نادرست است" });
  }

  // consume — atomic single-use: only the request that flips consumed_at from
  // NULL wins. A concurrent verify that read the same challenge gets zero rows
  // back and is rejected, so one code can never mint two sessions.
  const consumed = await db
    .update(otpChallenge)
    .set({ consumedAt: new Date() })
    .where(and(eq(otpChallenge.id, challenge.id), isNull(otpChallenge.consumedAt)))
    .returning({ id: otpChallenge.id });
  if (consumed.length === 0) {
    throw Errors.validation({ otp: "کد منقضی شده یا وجود ندارد" });
  }

  // find-or-create user
  const isEmail = identifier.includes("@");
  const where = isEmail
    ? eq(user.email, identifier.toLowerCase())
    : eq(user.phoneHash, identifierHash);

  const [existing] = await db.select().from(user).where(where).limit(1);
  if (existing) {
    if (existing.status === "deleted") throw Errors.forbidden();
    return { userId: existing.id, isNewUser: false };
  }

  const [created] = await db
    .insert(user)
    .values(
      isEmail
        ? { email: identifier.toLowerCase() }
        : { phoneHash: identifierHash, phoneEnc: encryptPhone(identifier) },
    )
    .returning({ id: user.id });

  if (!created) throw Errors.internal();
  return { userId: created.id, isNewUser: true };
}
