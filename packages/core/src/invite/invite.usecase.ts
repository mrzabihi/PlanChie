import { z } from "zod";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, invite as inviteTable, inviteAccessGrant as grantTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { generateToken, sha256 } from "../auth/crypto";
import { rateLimitCheck } from "../auth/dev-store";
import { hashPassword, verifyPassword } from "./password-hasher";
import { Invite, newInviteId } from "./invite.entity";
import { decideReveal, toShell } from "./invite.domain";
import { getPlan } from "../plan/get-plan.usecase";
import type { InviteShell } from "./invite.domain";
import {
  devCancelInvite,
  devConsumeInviteUse,
  devCreateGrant,
  devCreateInvite,
  devFindGrant,
  devGetInvite,
  devListAllInvites,
  devRevokeAllGrantsForInvite,
  isDevInviteMode,
} from "./dev-store";

/**
 * Invitation use-cases (JTBD J2 — «دعوت‌نامه»).
 *
 * The invite id is an un-guessable 128-bit token (the only thing in the URL).
 * An optional password gates reveal; its hash is the only thing persisted.
 * After a successful unlock a scoped AccessGrant is issued: an opaque token
 * whose SHA-256 is stored, bound to that invite + a browser session (HttpOnly
 * cookie) + a finite duration. Every authorized read re-checks the grant.
 *
 * Four states (JTBD §9) are all covered by one path:
 *   public no-password  → `passwordHash === null` (locked=false)
 *   public + password   → locked shell, discoverable teaser only
 *   private + invite    → invite link IS the credential (open invite)
 *   private + invite+password → link + password
 */

const DEFAULT_TEASER = "یه دعوت منتظرته";
const GRANT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const UNLOCK_LIMIT = 5;
const UNLOCK_WINDOW_MS = 15 * 60 * 1000;

export const createInviteInput = z.object({
  planId: z.string().trim().min(1).max(80),
  /** Real plan title — revealed only after unlock (private). */
  title: z.string().trim().min(1).max(120),
  /** Safe locked-shell headline; must NOT contain private details. */
  teaser: z.string().trim().max(120).optional(),
  /** Present ⇒ locked. Raw password never persists; only its hash does. */
  password: z.string().min(4).max(200).optional(),
  coverUrl: z.string().trim().max(500).nullable().optional(),
  startAt: z.number().int().nonnegative().nullable().optional(),
  endAt: z.number().int().nonnegative().nullable().optional(),
  locationSummary: z.string().trim().max(240).nullable().optional(),
  expiresAt: z.number().int().nonnegative().nullable().optional(),
  maxUses: z.number().int().positive().nullable().optional(),
});
export type CreateInviteInput = z.infer<typeof createInviteInput>;

export interface CreateInviteContext {
  userId: string;
}

/** The full details revealed only after a valid unlock. */
export interface AuthorizedInvite {
  id: string;
  planId: string;
  title: string;
  coverUrl: string | null;
  startAt: number | null;
  endAt: number | null;
  locationSummary: string | null;
  locked: boolean;
  /**
   * The plan's world/category — used by the invite page and Story card to pick
   * a topic-matched illustration from the asset registry when the plan has no
   * uploaded cover. Null when the plan has no world.
   */
  world: string | null;
  /**
   * The plan's explicit sticker choice (J1). When present, the invite page and
   * Story card render this sticker as the event image instead of a generic
   * fallback. Null = auto/none.
   */
  artChoice: { kind: string; id?: number | null } | null;
  /** Plan visibility — a private plan must never be publicly shareable. */
  visibility: string;
  /** Host display name, if the plan has one (public-safe). */
  hostName: string | null;
}

export interface UnlockResult {
  grantToken: string;
  grantExpiresAt: number;
  invite: AuthorizedInvite;
}

// ── create ────────────────────────────────────────────────────────────────

export async function createInvite(
  rawInput: unknown,
  ctx: CreateInviteContext,
): Promise<{ id: string }> {
  const parsed = createInviteInput.safeParse(rawInput);
  if (!parsed.success) throw Errors.validation(parsed.error.flatten());
  const input = parsed.data;

  if (input.startAt !== null && input.startAt !== undefined && input.endAt != null) {
    if (input.endAt <= input.startAt) {
      throw Errors.validation({ endAt: "پایان دعوت باید بعد از شروع آن باشد." });
    }
  }

  // Authorization (BOLA prevention): only the plan's host may mint an invite for
  // it. Without this, anyone holding a confidential plan's id could create an
  // invite, unlock it, and receive a grant that renders the private plan — the
  // exact gap G1 was meant to close. A foreign id is reported as not-found so it
  // never confirms the plan exists.
  const plan = await getPlan(input.planId);
  if (!plan) throw Errors.notFound("پلن");
  if (plan.hostId !== ctx.userId) throw Errors.forbidden("فقط میزبان پلن می‌تواند دعوت بسازد");

  const passwordHash = input.password ? await hashPassword(input.password) : null;

  if (isDevInviteMode()) {
    const created = devCreateInvite({
      id: newInviteId(),
      planId: input.planId,
      title: input.title,
      teaser: input.teaser ?? DEFAULT_TEASER,
      passwordHash,
      coverUrl: input.coverUrl ?? null,
      startAt: input.startAt ?? null,
      endAt: input.endAt ?? null,
      locationSummary: input.locationSummary ?? null,
      expiresAt: input.expiresAt ?? null,
      maxUses: input.maxUses ?? null,
      createdBy: ctx.userId,
    });
    return { id: created.id };
  }

  const [row] = await db
    .insert(inviteTable)
    .values({
      id: newInviteId(),
      planId: input.planId,
      title: input.title,
      teaser: input.teaser ?? DEFAULT_TEASER,
      passwordHash,
      coverUrl: input.coverUrl ?? null,
      startAt: input.startAt ? new Date(input.startAt) : null,
      endAt: input.endAt ? new Date(input.endAt) : null,
      locationSummary: input.locationSummary ?? null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      maxUses: input.maxUses ?? null,
      createdBy: ctx.userId,
    })
    .returning({ id: inviteTable.id });

  if (!row) throw Errors.internal();
  return { id: row.id };
}

// ── shell (public, never leaks) ───────────────────────────────────────────

export async function getInviteShell(id: string): Promise<InviteShell | null> {
  const invite = await loadInvite(id);
  if (!invite) return null;
  return toShell(invite, Date.now());
}

// ── unlock ────────────────────────────────────────────────────────────────

export async function unlockInvite(
  id: string,
  password: string | undefined,
  opts: { origin?: string; clientKey?: string } = {},
): Promise<UnlockResult> {
  // SE05: key the unlock limit on a server-derived client identity, NOT the
  // attacker-controlled `Origin` header — rotating the Origin header would
  // otherwise mint a fresh bucket per guess (unlimited password attempts).
  // Prefer the caller-supplied clientKey (IP from the request); fall back to
  // `origin` only for callers that don't provide it (tests / internal use).
  const clientKey = opts.clientKey ?? opts.origin ?? "unknown";
  const unlockLimit = rateLimitCheck(`invite:unlock:${id}:${clientKey}`, UNLOCK_LIMIT, UNLOCK_WINDOW_MS);
  if (!unlockLimit.allowed) {
    throw Errors.rateLimited(unlockLimit.retryAfterSeconds);
  }

  const invite = await loadInviteOrThrow(id);
  const reveal = decideReveal(invite, Date.now());
  if (!reveal.ok) {
    if (reveal.reason === "cancelled") throw Errors.invitationInvalid("این دعوت لغو شده است.");
    if (reveal.reason === "expired") throw Errors.invitationExpired();
    throw Errors.invitationExhausted();
  }

  if (invite.isLocked()) {
    if (typeof password !== "string" || password.length === 0) {
      throw Errors.invitationInvalid("رمز دعوت را وارد کن.");
    }
    // Constant-time verify against the stored hash (Argon2id/scrypt).
    const ok = await verifyPassword(password, invite.passwordHash ?? "");
    if (!ok) throw Errors.forbidden("رمز دعوت درست نیست.");
  }

  // Consume a use atomically (enforces maxUses under concurrency).
  const consumed = await consumeUse(id);
  if (!consumed) throw Errors.invitationExhausted();

  const grantToken = generateToken(32);
  const grantExpiresAt = Date.now() + GRANT_TTL_MS;
  const grantTokenHash = sha256(grantToken);

  if (isDevInviteMode()) {
    devCreateGrant({ grantTokenHash, inviteId: id, expiresAt: grantExpiresAt });
  } else {
    await db.insert(grantTable).values({
      inviteId: id,
      grantTokenHash,
      expiresAt: new Date(grantExpiresAt),
    });
  }

  return { grantToken, grantExpiresAt, invite: await toAuthorized(invite) };
}

// ── authorized read (re-checks the grant every time) ──────────────────────

export async function getAuthorizedInvite(
  id: string,
  grantToken: string | null,
): Promise<AuthorizedInvite | null> {
  if (!grantToken) return null;

  const grant = await findGrant(sha256(grantToken));
  if (!grant || grant.inviteId !== id) return null;

  const invite = await loadInvite(id);
  if (!invite) return null;
  if (!decideReveal(invite, Date.now()).ok) return null;

  return toAuthorized(invite);
}

/** The ids of every invite that belongs to a plan (dev + DB). */
async function listInviteIdsForPlan(planId: string): Promise<Set<string>> {
  if (isDevInviteMode()) {
    return new Set(
      devListAllInvites()
        .filter((i) => i.planId === planId)
        .map((i) => i.id),
    );
  }
  const rows = await db
    .select({ id: inviteTable.id })
    .from(inviteTable)
    .where(eq(inviteTable.planId, planId));
  return new Set(rows.map((r) => r.id));
}

/**
 * Whether ANY of the viewer's grant tokens authorizes access to a specific PLAN.
 *
 * A confidential plan's page must only render for a viewer who holds a valid,
 * unexpired, unrevoked grant issued by an invite that belongs to that plan.
 * The URL alone is never authorization (owner directive 2026-12-14, gap G1).
 *
 * The caller passes every invite-grant cookie value it holds; this returns true
 * only when one of them is a live grant for an invite of THIS plan. Fails closed
 * on every path (no tokens, unknown/expired/revoked grant, wrong plan).
 */
export async function hasPlanAccessGrant(
  planId: string,
  grantTokens: readonly string[],
): Promise<boolean> {
  if (grantTokens.length === 0) return false;
  const planInviteIds = await listInviteIdsForPlan(planId);
  if (planInviteIds.size === 0) return false;
  for (const token of grantTokens) {
    if (!token) continue;
    const grant = await findGrant(sha256(token));
    if (!grant || !planInviteIds.has(grant.inviteId)) continue;
    const invite = await loadInvite(grant.inviteId);
    if (!invite) continue;
    // The invite itself must still be revealable (not cancelled/expired/exhausted).
    if (decideReveal(invite, Date.now()).ok) return true;
  }
  return false;
}

// ── cancel (invalidate prior grants) ──────────────────────────────────────

export async function cancelInvite(id: string, userId: string): Promise<void> {
  const invite = await loadInvite(id);
  if (!invite) throw Errors.invitationInvalid();
  if (invite.toJSON().createdBy !== userId) throw Errors.forbidden();

  if (isDevInviteMode()) {
    devCancelInvite(id);
    devRevokeAllGrantsForInvite(id);
    return;
  }
  await db.update(inviteTable).set({ status: "cancelled" }).where(eq(inviteTable.id, id));
  await db
    .update(grantTable)
    .set({ revokedAt: new Date() })
    .where(and(eq(grantTable.inviteId, id), isNull(grantTable.revokedAt)));
}

// ── internals ─────────────────────────────────────────────────────────────

/** Active invitation created by the user (host view) — for the profile dashboard. */
export interface MyInviteSummary {
  id: string;
  title: string;
  status: "active" | "cancelled";
  usesCount: number;
  maxUses: number | null;
  expiresAt: number | null;
  createdAt: number;
}

/** List a user's own active invites (the «دعوتنامههای من» dashboard stat). */
export async function listMyInvites(userId: string): Promise<MyInviteSummary[]> {
  if (isDevInviteMode()) {
    return devListAllInvites()
      .filter((i) => i.createdBy === userId && i.status === "active")
      .map((i) => ({
        id: i.id,
        title: i.title,
        status: i.status,
        usesCount: i.usesCount,
        maxUses: i.maxUses,
        expiresAt: i.expiresAt,
        createdAt: i.createdAt,
      }));
  }

  const rows = await db
    .select({
      id: inviteTable.id,
      title: inviteTable.title,
      status: inviteTable.status,
      usesCount: inviteTable.usesCount,
      maxUses: inviteTable.maxUses,
      expiresAt: inviteTable.expiresAt,
      createdAt: inviteTable.createdAt,
    })
    .from(inviteTable)
    .where(and(eq(inviteTable.createdBy, userId), eq(inviteTable.status, "active")));

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    usesCount: r.usesCount,
    maxUses: r.maxUses,
    expiresAt: r.expiresAt ? r.expiresAt.getTime() : null,
    createdAt: r.createdAt.getTime(),
  }));
}

async function toAuthorized(invite: Invite): Promise<AuthorizedInvite> {
  const p = invite.toJSON();
  // Enrich with the plan's world/artChoice/visibility so the invite page and
  // Story card can pick a topic-matched illustration and refuse to publicly
  // share a private plan. A missing plan degrades gracefully (nulls).
  const plan = await getPlan(p.planId);
  return {
    id: p.id,
    planId: p.planId,
    title: p.title,
    coverUrl: p.coverUrl,
    startAt: p.startAt,
    endAt: p.endAt,
    locationSummary: p.locationSummary,
    locked: invite.isLocked(),
    world: plan?.world ?? null,
    artChoice: plan?.artChoice ?? null,
    visibility: plan?.visibility ?? "private",
    hostName: null,
  };
}

async function loadInvite(id: string): Promise<Invite | null> {
  if (isDevInviteMode()) {
    const i = devGetInvite(id);
    return i ? Invite.fromPersistence({ ...i }) : null;
  }
  const [row] = await db.select().from(inviteTable).where(eq(inviteTable.id, id)).limit(1);
  if (!row) return null;
  return Invite.fromPersistence({
    id: row.id,
    planId: row.planId,
    title: row.title,
    teaser: row.teaser,
    passwordHash: row.passwordHash,
    coverUrl: row.coverUrl,
    startAt: row.startAt ? row.startAt.getTime() : null,
    endAt: row.endAt ? row.endAt.getTime() : null,
    locationSummary: row.locationSummary,
    status: row.status,
    expiresAt: row.expiresAt ? row.expiresAt.getTime() : null,
    maxUses: row.maxUses,
    usesCount: row.usesCount,
    createdBy: row.createdBy,
    createdAt: row.createdAt.getTime(),
  });
}

async function loadInviteOrThrow(id: string): Promise<Invite> {
  const invite = await loadInvite(id);
  if (!invite) throw Errors.invitationInvalid();
  return invite;
}

/** Atomically consume one use; false = already exhausted. */
async function consumeUse(id: string): Promise<boolean> {
  if (isDevInviteMode()) return devConsumeInviteUse(id);
  const [row] = await db
    .update(inviteTable)
    .set({ usesCount: sql`${inviteTable.usesCount} + 1` })
    .where(
      and(
        eq(inviteTable.id, id),
        sql`${inviteTable.maxUses} IS NULL OR ${inviteTable.usesCount} < ${inviteTable.maxUses}`,
      ),
    )
    .returning({ usesCount: inviteTable.usesCount });
  return row !== undefined;
}

async function findGrant(grantTokenHash: string): Promise<{ inviteId: string } | null> {
  if (isDevInviteMode()) {
    const g = devFindGrant(grantTokenHash);
    return g ? { inviteId: g.inviteId } : null;
  }
  const [row] = await db
    .select({ inviteId: grantTable.inviteId })
    .from(grantTable)
    .where(
      and(
        eq(grantTable.grantTokenHash, grantTokenHash),
        isNull(grantTable.revokedAt),
        gt(grantTable.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return row ?? null;
}
