/**
 * Donation intent domain (owner directive 2026-12-13) — pure, testable, no DB.
 *
 * A donation is an OPTIONAL extra amount a guest may add to a free (or paid)
 * experience to support the host. The *intent* is recorded and validated here;
 * the actual charge stays R5-gated (no live payment gateway), so an intent is
 * never marked paid by this module. All money math is in integer minor units
 * (IRR) to avoid floating-point drift.
 *
 * The supporter stamp is a passport reward for a guest who donated. Its rule is
 * pure and testable, but issuance is gated on a *verified* payment — which does
 * not exist yet — so `supporterStampEligible` returns false for any intent that
 * is not `paid`.
 */

export type DonationStatus = "pending_payment" | "paid" | "cancelled";

export interface DonationIntentProps {
  id: string;
  planId: string;
  userId: string;
  /** Donation amount in minor units (IRR). */
  amount: number;
  currency: "IRR";
  status: DonationStatus;
  /** Optional short public message from the supporter (never PII). */
  message: string | null;
  createdAt: Date;
}

/** Bounds for a single donation (minor units). */
export const DONATION_MIN = 10_000; // 1,000 Toman
export const DONATION_MAX = 500_000_000; // 50,000,000 Toman
export const DONATION_MESSAGE_MAX = 140;

export type DonationRejection =
  | "below_min"
  | "above_max"
  | "not_integer"
  | "message_too_long";

export type DonationValidation =
  | { ok: true; amount: number; message: string | null }
  | { ok: false; reason: DonationRejection };

/**
 * Validate a donation amount + optional message. The amount must be a positive
 * integer within [DONATION_MIN, DONATION_MAX]; the message is trimmed and capped.
 */
export function validateDonation(
  rawAmount: number,
  rawMessage?: string | null,
): DonationValidation {
  if (!Number.isInteger(rawAmount)) return { ok: false, reason: "not_integer" };
  if (rawAmount < DONATION_MIN) return { ok: false, reason: "below_min" };
  if (rawAmount > DONATION_MAX) return { ok: false, reason: "above_max" };

  const message = rawMessage?.trim() ?? "";
  if (message.length > DONATION_MESSAGE_MAX) {
    return { ok: false, reason: "message_too_long" };
  }
  return { ok: true, amount: rawAmount, message: message.length > 0 ? message : null };
}

/** Persian, user-facing reason for a rejection (no Latin punctuation). */
export function donationRejectionMessage(reason: DonationRejection): string {
  switch (reason) {
    case "below_min":
      return "کمترین مبلغ حمایت هزار تومان است";
    case "above_max":
      return "بیشترین مبلغ حمایت پنجاه میلیون تومان است";
    case "not_integer":
      return "مبلغ حمایت باید عدد صحیح باشد";
    case "message_too_long":
      return "پیام حمایت بیش از حد بلند است";
  }
}

/**
 * The supporter stamp is earned only by a guest whose donation was actually
 * PAID (verified server-side). Since payment is R5-gated, no intent is ever
 * `paid` today — so this correctly returns false and never fabricates a reward.
 */
export function supporterStampEligible(intent: Pick<DonationIntentProps, "status" | "amount">): boolean {
  return intent.status === "paid" && intent.amount > 0;
}

/** Sum of paid donations for a plan (minor units) — honest, paid-only total. */
export function totalPaidDonations(intents: DonationIntentProps[]): number {
  return intents.reduce((sum, i) => (i.status === "paid" ? sum + i.amount : sum), 0);
}
