import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, otpChallenge, user } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { generateOtp, hmac, safeEqualHex, sha256 } from "./crypto";

/**
 * OTP request + verify. ADR-0003.
 * - 6 digits, 2-minute TTL, max 5 attempts.
 * - OTP never logged; identifier stored as hash only.
 * - No user enumeration: request always returns the same shape.
 */

const OTP_TTL_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export const requestOtpInput = z.object({
  identifier: z.string().trim().min(3),
  channel: z.enum(["sms", "email"]).default("sms"),
});

export interface RequestOtpResult {
  /** In dev, the OTP is returned so it can be used without an SMS provider. */
  devOtp?: string;
}

export async function requestOtp(rawInput: unknown): Promise<RequestOtpResult> {
  const parsed = requestOtpInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { identifier, channel } = parsed.data;

  const identifierHash = hmac(identifier);
  const otp = generateOtp();
  const otpHash = sha256(otp + identifierHash);

  await db.insert(otpChallenge).values({
    identifierHash,
    channel,
    otpHash,
    maxAttempts: MAX_ATTEMPTS,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  // TODO(R1+): send via SmsAdapter/EmailAdapter. For now, dev returns it.
  const devOtp = process.env.NODE_ENV !== "production" ? otp : undefined;
  return devOtp ? { devOtp } : {};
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
  const parsed = verifyOtpInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const { identifier, otp } = parsed.data;

  const identifierHash = hmac(identifier);
  const expected = sha256(otp + identifierHash);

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
    throw Errors.validation({ otp: "کد نادرست است." });
  }

  // consume
  await db
    .update(otpChallenge)
    .set({ consumedAt: new Date() })
    .where(eq(otpChallenge.id, challenge.id));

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
        : { phoneHash: identifierHash },
    )
    .returning({ id: user.id });

  if (!created) throw Errors.internal();
  return { userId: created.id, isNewUser: true };
}
