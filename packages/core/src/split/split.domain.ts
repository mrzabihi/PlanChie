/**
 * PR09 — Split bills («دنگ‌ها»).
 *
 * A host records who paid for a plan and how the total is divided between
 * participants. Money is integer Rial only — no floats. The core invariant is
 * that the shares sum EXACTLY to the total, so every person's balance
 * (`paid − owed`) is correct and the balances sum to zero.
 *
 * Payment information (e.g. a card/transfer reference) is sensitive: it is
 * encrypted at rest with AES-256-GCM (fail-closed when the key is missing) and
 * only a masked form (`****1234`) ever leaves this module in a view model.
 *
 * A host-recorded entry is ALWAYS `confirmation: "manual"`. It is never a
 * gateway confirmation — the label says so honestly and `isGatewayConfirmed`
 * is always false.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type SplitConfirmation = "manual";

export interface SplitShareInput {
  userId: string;
  /** Integer Rial. */
  amount: number;
}

export interface SplitBillProps {
  id: string;
  planId: string;
  hostId: string;
  payerId: string;
  /** Integer Rial. */
  total: number;
  shares: SplitShareInput[];
  /** AES-256-GCM ciphertext of the payment reference; never returned in a view. */
  paymentRefEnc: string | null;
  /** Masked form shown to the host (e.g. `****1234`). */
  paymentRefMasked: string | null;
  confirmation: SplitConfirmation;
  note: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface SplitBalance {
  userId: string;
  /** What this person paid toward the bill (the payer paid the total). */
  paid: number;
  /** What this person owes (their share). */
  owed: number;
  /** paid − owed: positive = should receive, negative = owes. */
  balance: number;
}

export interface SplitBillView {
  id: string;
  planId: string;
  payerId: string;
  total: number;
  shares: SplitShareInput[];
  balances: SplitBalance[];
  paymentRefMasked: string | null;
  confirmation: SplitConfirmation;
  confirmationLabel: string;
  note: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Honest label: a manual host entry is not a gateway confirmation. */
export const MANUAL_CONFIRMATION_LABEL = "ثبت دستی توسط میزبان؛ تأیید درگاه نیست";

export type SplitValidation = { ok: true } | { ok: false; message: string };

/**
 * Cross-field validation of a split bill. Pure and shared by create and update
 * so the same rules hold on every write path.
 */
export function validateSplitInput(input: {
  payerId: string;
  total: number;
  shares: SplitShareInput[];
}): SplitValidation {
  if (!Number.isInteger(input.total) || input.total <= 0) {
    return { ok: false, message: "مبلغ کل باید عدد صحیح و بزرگ‌تر از صفر باشد" };
  }
  if (!Array.isArray(input.shares) || input.shares.length === 0) {
    return { ok: false, message: "دست‌کم یک سهم لازم است" };
  }
  const seen = new Set<string>();
  let sum = 0;
  for (const share of input.shares) {
    if (!share.userId || !share.userId.trim()) {
      return { ok: false, message: "شناسهٔ هر سهم‌دار لازم است" };
    }
    if (!Number.isInteger(share.amount) || share.amount < 0) {
      return { ok: false, message: "مبلغ هر سهم باید عدد صحیح و نامنفی باشد" };
    }
    if (seen.has(share.userId)) {
      return { ok: false, message: "هر نفر فقط یک بار می‌تواند در سهم‌ها باشد" };
    }
    seen.add(share.userId);
    sum += share.amount;
  }
  if (sum !== input.total) {
    return { ok: false, message: "جمع سهم‌ها باید دقیقاً برابر مبلغ کل باشد" };
  }
  if (!seen.has(input.payerId)) {
    return { ok: false, message: "پرداخت‌کننده باید یکی از سهم‌داران باشد" };
  }
  return { ok: true };
}

/**
 * Per-person balances. The payer paid the whole total; everyone owes their
 * share. When the shares sum to the total, the balances sum to zero.
 */
export function computeBalances(
  payerId: string,
  total: number,
  shares: SplitShareInput[],
): SplitBalance[] {
  return shares.map((share) => {
    const paid = share.userId === payerId ? total : 0;
    return {
      userId: share.userId,
      paid,
      owed: share.amount,
      balance: paid - share.amount,
    };
  });
}

/**
 * Mask a payment reference for display: only the last 4 characters survive.
 * Short values are fully masked so nothing sensitive leaks.
 */
export function maskPaymentRef(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 4) return "****";
  return `****${trimmed.slice(-4)}`;
}

// ── Encryption at rest (AES-256-GCM, fail-closed) ───────────────────────────

function splitKey(): Buffer | null {
  const b64 = process.env.SPLIT_PAYMENT_ENC_KEY;
  if (!b64) return null;
  try {
    const buf = Buffer.from(b64, "base64");
    return buf.length === 32 ? buf : null;
  } catch {
    return null;
  }
}

/**
 * Encrypt a payment reference. Returns null when the key is missing or
 * malformed so the caller REJECTS the write rather than storing plaintext.
 * Stored format: `v1$<iv-b64>$<ciphertext-b64>$<tag-b64>`.
 */
export function encryptPaymentRef(raw: string): string | null {
  const key = splitKey();
  if (!key) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(raw, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), ct.toString("base64"), tag.toString("base64")].join("$");
}

export function decryptPaymentRef(stored: string): string | null {
  const key = splitKey();
  if (!key) return null;
  const [v, ivB64, ctB64, tagB64] = stored.split("$");
  if (v !== "v1" || !ivB64 || !ctB64 || !tagB64) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(ctB64, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}

/** A host-recorded entry is never a gateway confirmation. */
export function isGatewayConfirmed(_bill: { confirmation: SplitConfirmation }): boolean {
  return false;
}

/**
 * Build the safe view model. Deliberately omits `paymentRefEnc` and the raw
 * reference — only the masked form is exposed.
 */
export function toSplitBillView(bill: SplitBillProps): SplitBillView {
  return {
    id: bill.id,
    planId: bill.planId,
    payerId: bill.payerId,
    total: bill.total,
    shares: bill.shares.map((s) => ({ userId: s.userId, amount: s.amount })),
    balances: computeBalances(bill.payerId, bill.total, bill.shares),
    paymentRefMasked: bill.paymentRefMasked,
    confirmation: bill.confirmation,
    confirmationLabel: MANUAL_CONFIRMATION_LABEL,
    note: bill.note,
    createdAt: bill.createdAt,
    updatedAt: bill.updatedAt,
  };
}
