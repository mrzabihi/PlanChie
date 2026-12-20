import { and, eq } from "drizzle-orm";
import { db, passportShare } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { generateToken, sha256 } from "../auth/crypto";
import { isDevNoDbMode } from "../dev-mode";
import { getPlan } from "../plan/get-plan.usecase";
import { listStamps } from "./usecase";
import {
  devFindShareByTokenHash,
  devInsertShare,
  devListSharesForUser,
  devRevokeShare,
} from "./share.dev-store";

/**
 * PS07 — «یک یادگاری را امن به اشتراک بگذارم».
 *
 * A share link is an un-guessable token; only its SHA-256 is stored. The card
 * is a REDACTED snapshot built from an explicit allowlist — never invite data,
 * birth date, QR, exact address, phone, email, or national id. Revoking sets
 * `revoked_at`; a revoked (or expired) link is rejected.
 *
 * Privacy rules encoded here:
 *  - The owner must have a stamp for the experience (ownership).
 *  - A private/confidential plan never exposes location (city/venue) even if
 *    the allowlist asks for it.
 *  - The exact address is not part of the card shape at all.
 *  - The raw token is returned ONCE at creation and never persisted.
 */

/** The ONLY fields a share card may ever contain. */
export const SHARE_ALLOWLIST_FIELDS = [
  "title",
  "world",
  "date",
  "city",
  "venue",
  "stamp",
  "displayName",
] as const;

export type ShareAllowlistField = (typeof SHARE_ALLOWLIST_FIELDS)[number];

/** Fields that must NEVER appear in a share card (defense in depth). */
export const SHARE_FORBIDDEN_FIELDS = [
  "invite",
  "inviteToken",
  "birthDate",
  "birthFa",
  "birthEn",
  "qr",
  "qrCode",
  "exactAddress",
  "addressExact",
  "phone",
  "email",
  "nationalId",
  "nationalIdEnc",
] as const;

export interface ShareCard {
  title?: string;
  world?: string;
  date?: string;
  city?: string;
  venue?: string;
  stamp?: string;
  displayName?: string;
}

export interface PassportShareView {
  id: string;
  planId: string;
  allowlist: ShareAllowlistField[];
  card: ShareCard;
  revokedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface CreatedShare {
  share: PassportShareView;
  /** Raw token — returned ONCE, never stored. */
  token: string;
  /** Relative public path for the share card. */
  path: string;
}

const DEFAULT_ALLOWLIST: ShareAllowlistField[] = ["title", "world", "date", "stamp"];

function normalizeAllowlist(input: unknown): ShareAllowlistField[] {
  if (!Array.isArray(input)) return [...DEFAULT_ALLOWLIST];
  const allowed = new Set<string>(SHARE_ALLOWLIST_FIELDS);
  const out: ShareAllowlistField[] = [];
  for (const raw of input) {
    if (typeof raw === "string" && allowed.has(raw) && !out.includes(raw as ShareAllowlistField)) {
      out.push(raw as ShareAllowlistField);
    }
  }
  return out.length > 0 ? out : [...DEFAULT_ALLOWLIST];
}

function validateIds(planId: string, shareId?: string): void {
  if (!planId || typeof planId !== "string" || planId.length > 200) {
    throw Errors.invalid("شناسهٔ تجربه معتبر نیست");
  }
  if (shareId !== undefined && (!shareId || typeof shareId !== "string" || shareId.length > 200)) {
    throw Errors.invalid("شناسهٔ اشتراک معتبر نیست");
  }
}

function jalaliDateLabel(iso: string | null): string | undefined {
  if (!iso) return undefined;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return new Intl.DateTimeFormat("fa-IR", {
    calendar: "persian",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(d);
}

interface CardSource {
  title: string;
  world: string | null;
  occurredAt: string | null;
  venueName: string | null;
  city: string | null;
  isPublic: boolean;
  displayName: string | null;
}

/**
 * Build the redacted card from an explicit allowlist. Only allowlisted fields
 * are copied; a private plan never exposes location; forbidden fields are
 * never read from the source at all.
 */
export function buildShareCard(
  source: CardSource,
  allowlist: ShareAllowlistField[],
): ShareCard {
  const card: ShareCard = {};
  const allow = new Set<ShareAllowlistField>(allowlist);

  if (allow.has("title") && source.title.trim()) card.title = source.title.trim();
  if (allow.has("world") && source.world) card.world = source.world;
  if (allow.has("date")) {
    const label = jalaliDateLabel(source.occurredAt);
    if (label) card.date = label;
  }
  // Location is only ever exposed for a PUBLIC plan.
  if (source.isPublic) {
    if (allow.has("city") && source.city) card.city = source.city;
    if (allow.has("venue") && source.venueName) card.venue = source.venueName;
  }
  if (allow.has("stamp")) card.stamp = "تجربه ثبت شد";
  if (allow.has("displayName") && source.displayName) card.displayName = source.displayName;

  return card;
}

function toView(row: {
  id: string;
  planId: string;
  allowlist: unknown;
  card: unknown;
  revokedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}): PassportShareView {
  return {
    id: row.id,
    planId: row.planId,
    allowlist: normalizeAllowlist(row.allowlist),
    card: (row.card ?? {}) as ShareCard,
    revokedAt: row.revokedAt,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
  };
}

/** Owner-scoped list of the member's share links (never includes the token). */
export async function listPassportShares(userId: string): Promise<PassportShareView[]> {
  if (isDevNoDbMode()) {
    return devListSharesForUser(userId).map((s) =>
      toView({
        id: s.id,
        planId: s.planId,
        allowlist: s.allowlist,
        card: s.card,
        revokedAt: s.revokedAt,
        expiresAt: s.expiresAt,
        createdAt: new Date(s.createdAt).toISOString(),
      }),
    );
  }

  const rows = await db
    .select()
    .from(passportShare)
    .where(eq(passportShare.userId, userId));
  return rows
    .map((r) =>
      toView({
        id: r.id,
        planId: r.planId,
        allowlist: r.allowlist,
        card: r.card,
        revokedAt: r.revokedAt ? r.revokedAt.toISOString() : null,
        expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      }),
    )
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/** Preview the redacted card WITHOUT creating a link. */
export async function previewPassportShare(input: {
  userId: string;
  planId: string;
  allowlist?: unknown;
}): Promise<{ card: ShareCard; allowlist: ShareAllowlistField[] }> {
  validateIds(input.planId);
  const allowlist = normalizeAllowlist(input.allowlist);

  const stamp = (await listStamps(input.userId)).find((s) => s.planId === input.planId);
  if (!stamp) throw Errors.notFound("تجربه");

  const plan = await getPlan(input.planId);
  if (!plan) throw Errors.notFound("پلن");

  const card = buildShareCard(
    {
      title: plan.title,
      world: plan.world,
      occurredAt: plan.endsAt ? plan.endsAt.toISOString() : stamp.earnedAt,
      venueName: plan.location?.venueName ?? null,
      city: null,
      isPublic: plan.visibility === "public",
      displayName: null,
    },
    allowlist,
  );
  return { card, allowlist };
}

/**
 * Create a share link for one of the owner's stamped experiences.
 * The raw token is returned ONCE; only its SHA-256 is persisted.
 */
export async function createPassportShare(input: {
  userId: string;
  planId: string;
  allowlist?: unknown;
  expiresAt?: string | null;
  now?: number;
}): Promise<CreatedShare> {
  validateIds(input.planId);
  const now = input.now ?? Date.now();
  const allowlist = normalizeAllowlist(input.allowlist);

  const stamp = (await listStamps(input.userId)).find((s) => s.planId === input.planId);
  if (!stamp) throw Errors.notFound("تجربه");

  const plan = await getPlan(input.planId);
  if (!plan) throw Errors.notFound("پلن");

  const card = buildShareCard(
    {
      title: plan.title,
      world: plan.world,
      occurredAt: plan.endsAt ? plan.endsAt.toISOString() : stamp.earnedAt,
      venueName: plan.location?.venueName ?? null,
      city: null,
      isPublic: plan.visibility === "public",
      displayName: null,
    },
    allowlist,
  );

  const token = generateToken(32);
  const tokenHash = sha256(token);
  const expiresAt = input.expiresAt ?? null;

  if (isDevNoDbMode()) {
    const row = devInsertShare({
      userId: input.userId,
      planId: input.planId,
      tokenHash,
      allowlist,
      card: card as Record<string, unknown>,
      expiresAt,
      now,
    });
    return {
      share: toView({
        id: row.id,
        planId: row.planId,
        allowlist: row.allowlist,
        card: row.card,
        revokedAt: row.revokedAt,
        expiresAt: row.expiresAt,
        createdAt: new Date(row.createdAt).toISOString(),
      }),
      token,
      path: `/share/${token}`,
    };
  }

  const [row] = await db
    .insert(passportShare)
    .values({
      userId: input.userId,
      planId: input.planId,
      tokenHash,
      allowlist,
      card: card as Record<string, unknown>,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
    })
    .returning();

  if (!row) throw Errors.internal();

  return {
    share: toView({
      id: row.id,
      planId: row.planId,
      allowlist: row.allowlist,
      card: row.card,
      revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
      expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }),
    token,
    path: `/share/${token}`,
  };
}

/**
 * Public read of a share card by its raw token. A revoked or expired link is
 * rejected (404 — never reveal whether the token existed). Returns ONLY the
 * redacted card snapshot.
 */
export async function getPublicShare(
  token: string,
  now: number = Date.now(),
): Promise<{ card: ShareCard; createdAt: string } | null> {
  if (!token || typeof token !== "string" || token.length > 200) return null;
  const tokenHash = sha256(token);

  if (isDevNoDbMode()) {
    const row = devFindShareByTokenHash(tokenHash);
    if (!row) return null;
    if (row.revokedAt) return null;
    if (row.expiresAt && Date.parse(row.expiresAt) <= now) return null;
    return { card: row.card as ShareCard, createdAt: new Date(row.createdAt).toISOString() };
  }

  const [row] = await db
    .select()
    .from(passportShare)
    .where(eq(passportShare.tokenHash, tokenHash))
    .limit(1);
  if (!row) return null;
  if (row.revokedAt) return null;
  if (row.expiresAt && row.expiresAt.getTime() <= now) return null;
  return { card: row.card as ShareCard, createdAt: row.createdAt.toISOString() };
}

/** Owner-scoped revocation. A foreign share id is a 404 (no IDOR). */
export async function revokePassportShare(input: {
  userId: string;
  shareId: string;
  now?: number;
}): Promise<PassportShareView> {
  validateIds("placeholder", input.shareId);
  const now = input.now ?? Date.now();

  if (isDevNoDbMode()) {
    const existing = devListSharesForUser(input.userId).find((s) => s.id === input.shareId);
    if (!existing) throw Errors.notFound("اشتراک");
    const row = devRevokeShare(input.shareId, now);
    if (!row) throw Errors.notFound("اشتراک");
    return toView({
      id: row.id,
      planId: row.planId,
      allowlist: row.allowlist,
      card: row.card,
      revokedAt: row.revokedAt,
      expiresAt: row.expiresAt,
      createdAt: new Date(row.createdAt).toISOString(),
    });
  }

  const [existing] = await db
    .select()
    .from(passportShare)
    .where(and(eq(passportShare.id, input.shareId), eq(passportShare.userId, input.userId)))
    .limit(1);
  if (!existing) throw Errors.notFound("اشتراک");

  const [row] = await db
    .update(passportShare)
    .set({ revokedAt: existing.revokedAt ?? new Date(now) })
    .where(and(eq(passportShare.id, input.shareId), eq(passportShare.userId, input.userId)))
    .returning();
  if (!row) throw Errors.notFound("اشتراک");

  return toView({
    id: row.id,
    planId: row.planId,
    allowlist: row.allowlist,
    card: row.card,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  });
}
