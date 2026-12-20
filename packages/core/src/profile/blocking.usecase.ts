/**
 * ST09 — block list and precise-location consent.
 *
 * Two owner-scoped controls:
 *
 *   1. Block list (`blocked_user`): a member can block another account. A
 *      blocked account is hidden from the blocker's people search and
 *      collaborator picker. Un-blocking is a hard DELETE of the row and
 *      deliberately does NOT restore any membership, friendship, or
 *      collaborator relationship — those must be re-established with fresh
 *      consent.
 *
 *   2. Precise-location consent (`user.precise_location_consent`): explicit
 *      opt-in, default false. The product never turns GPS on automatically;
 *      the city is changed manually. Nothing here calls a geolocation API.
 *
 * The dev store mirrors the production table/column.
 */

import { and, desc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { Errors } from "@planchie/shared";
import {
  blockedUser,
  db,
  socialConnection as socialConnectionTable,
  user,
  userProfile,
} from "@planchie/db";
import {
  devGetPreciseLocationConsent,
  devGetUser,
  devSetPreciseLocationConsent,
} from "../auth/dev-store";
import {
  devBlockUser,
  devDeleteSocialConnection,
  devGetProfile,
  devGetVisibility,
  devIsBlocked,
  devListBlockedUsers,
  devUnblockUser,
  isDevProfileMode,
} from "./dev-store";
import { applyIdentityVisibility } from "./visibility";
import { visibilityFromColumns } from "./visibility.usecase";

export interface BlockedUserView {
  userId: string;
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
  blockedAt: string;
}

export interface LocationConsentView {
  /** Whether the owner has explicitly opted in to precise location. */
  preciseLocationConsent: boolean;
}

const targetIdSchema = z.string().trim().min(1).max(128);

export const blockUserInput = z.object({
  userId: targetIdSchema,
});

export const unblockUserInput = z.object({
  userId: targetIdSchema,
});

export const updateLocationConsentInput = z.object({
  consent: z.boolean(),
});

function toIso(value: Date | number): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

/**
 * Resolve a user's public display fields for the owner's block list. The
 * ST02 per-field visibility policy is applied server-side, exactly as on the
 * collaborator card — a private field comes back as null.
 */
async function resolvePublicIdentity(
  userId: string,
): Promise<{ displayName: string | null; handle: string | null; avatarUrl: string | null }> {
  if (isDevProfileMode()) {
    const u = devGetUser(userId);
    const p = devGetProfile(userId);
    const name =
      [p?.firstNameFa, p?.lastNameFa].filter(Boolean).join(" ").trim() ||
      u?.displayName ||
      null;
    return applyIdentityVisibility(
      { displayName: name, handle: u?.handle ?? null, avatarUrl: p?.avatarUrl ?? null },
      devGetVisibility(userId),
      "other",
    );
  }
  const [row] = await db
    .select({
      displayName: user.displayName,
      handle: user.handle,
      firstNameFa: userProfile.firstNameFa,
      lastNameFa: userProfile.lastNameFa,
      avatarUrl: userProfile.avatarUrl,
      nameVisibility: userProfile.nameVisibility,
      handleVisibility: userProfile.handleVisibility,
      avatarVisibility: userProfile.avatarVisibility,
      bioVisibility: userProfile.bioVisibility,
      cityVisibility: userProfile.cityVisibility,
      birthDateVisibility: userProfile.birthDateVisibility,
      activitiesVisibility: userProfile.activitiesVisibility,
    })
    .from(user)
    .leftJoin(userProfile, eq(userProfile.userId, user.id))
    .where(eq(user.id, userId))
    .limit(1);
  if (!row) return { displayName: null, handle: null, avatarUrl: null };
  const name =
    [row.firstNameFa, row.lastNameFa].filter(Boolean).join(" ").trim() ||
    row.displayName ||
    null;
  return applyIdentityVisibility(
    { displayName: name, handle: row.handle, avatarUrl: row.avatarUrl },
    visibilityFromColumns(row),
    "other",
  );
}

/**
 * Block another account for the owner. Idempotent: blocking an already-blocked
 * user is a no-op. A self-block is rejected. The target must exist.
 */
export async function blockUser(
  blockerId: string,
  input: z.input<typeof blockUserInput>,
): Promise<{ blocked: true }> {
  if (!blockerId) throw Errors.forbidden();
  const parsed = blockUserInput.parse(input);
  const blockedId = parsed.userId;
  if (blockedId === blockerId) throw Errors.invalid("نمی‌توانی خودت را مسدود کنی");

  if (isDevProfileMode()) {
    if (!devGetUser(blockedId)) throw Errors.notFound("کاربر");
    devBlockUser(blockerId, blockedId);
    // PR11: blocking cuts any existing friendship or pending request between
    // the pair. Un-blocking never restores it — fresh consent is required.
    devDeleteSocialConnection(blockerId, blockedId);
    return { blocked: true };
  }

  const [target] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, blockedId))
    .limit(1);
  if (!target) throw Errors.notFound("کاربر");

  await db
    .insert(blockedUser)
    .values({ blockerId, blockedId })
    .onConflictDoNothing({ target: [blockedUser.blockerId, blockedUser.blockedId] });
  // PR11: blocking cuts any existing friendship or pending request between
  // the pair. Un-blocking never restores it — fresh consent is required.
  await db
    .delete(socialConnectionTable)
    .where(
      or(
        and(
          eq(socialConnectionTable.requesterId, blockerId),
          eq(socialConnectionTable.addresseeId, blockedId),
        ),
        and(
          eq(socialConnectionTable.requesterId, blockedId),
          eq(socialConnectionTable.addresseeId, blockerId),
        ),
      ),
    );
  return { blocked: true };
}

/**
 * Un-block: hard DELETE of the block row. Deliberately does NOT touch
 * `plan_membership`, `channel_member`, `plan_join_request`, or
 * `plan_collaborator` — un-blocking never restores a relationship without
 * fresh consent. Idempotent.
 */
export async function unblockUser(
  blockerId: string,
  input: z.input<typeof unblockUserInput>,
): Promise<{ unblocked: true }> {
  if (!blockerId) throw Errors.forbidden();
  const parsed = unblockUserInput.parse(input);
  const blockedId = parsed.userId;

  if (isDevProfileMode()) {
    devUnblockUser(blockerId, blockedId);
    return { unblocked: true };
  }

  await db
    .delete(blockedUser)
    .where(and(eq(blockedUser.blockerId, blockerId), eq(blockedUser.blockedId, blockedId)));
  return { unblocked: true };
}

/** The owner's blocked users, newest first, with public identity resolved. */
export async function listMyBlockedUsers(blockerId: string): Promise<BlockedUserView[]> {
  if (!blockerId) throw Errors.forbidden();

  if (isDevProfileMode()) {
    const rows = devListBlockedUsers(blockerId);
    return Promise.all(
      rows.map(async (r) => ({
        userId: r.blockedId,
        ...(await resolvePublicIdentity(r.blockedId)),
        blockedAt: toIso(r.createdAt),
      })),
    );
  }

  const rows = await db
    .select({ blockedId: blockedUser.blockedId, createdAt: blockedUser.createdAt })
    .from(blockedUser)
    .where(eq(blockedUser.blockerId, blockerId))
    .orderBy(desc(blockedUser.createdAt));
  return Promise.all(
    rows.map(async (r) => ({
      userId: r.blockedId,
      ...(await resolvePublicIdentity(r.blockedId)),
      blockedAt: toIso(r.createdAt),
    })),
  );
}

/** Is `blockedId` blocked by `blockerId`? */
export async function isBlockedBy(blockerId: string, blockedId: string): Promise<boolean> {
  if (!blockerId || !blockedId) return false;
  if (isDevProfileMode()) return devIsBlocked(blockerId, blockedId);

  const [row] = await db
    .select({ id: blockedUser.id })
    .from(blockedUser)
    .where(and(eq(blockedUser.blockerId, blockerId), eq(blockedUser.blockedId, blockedId)))
    .limit(1);
  return Boolean(row);
}

/**
 * The ids the owner has blocked, for server-side filtering of people search.
 * Throws on a read failure so a caller fails closed (a 500) rather than
 * leaking a blocked account into results. A missing viewer id returns [].
 */
export async function getBlockedIdsForUser(
  blockerId: string | null | undefined,
): Promise<string[]> {
  if (!blockerId) return [];
  if (isDevProfileMode()) {
    return devListBlockedUsers(blockerId).map((r) => r.blockedId);
  }
  const rows = await db
    .select({ blockedId: blockedUser.blockedId })
    .from(blockedUser)
    .where(eq(blockedUser.blockerId, blockerId));
  return rows.map((r) => r.blockedId);
}

/** The owner's precise-location consent. Default false. */
export async function getMyLocationConsent(userId: string): Promise<LocationConsentView> {
  if (!userId) throw Errors.forbidden();
  if (isDevProfileMode()) {
    return { preciseLocationConsent: devGetPreciseLocationConsent(userId) };
  }
  const [row] = await db
    .select({ preciseLocationConsent: user.preciseLocationConsent })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return { preciseLocationConsent: row?.preciseLocationConsent ?? false };
}

/**
 * Explicit opt-in/opt-out for precise location. Turning it off is always
 * allowed; turning it on is the only way GPS could ever be used, and nothing
 * in the product enables it automatically.
 */
export async function updateMyLocationConsent(
  userId: string,
  input: z.input<typeof updateLocationConsentInput>,
): Promise<LocationConsentView> {
  if (!userId) throw Errors.forbidden();
  const parsed = updateLocationConsentInput.parse(input);

  if (isDevProfileMode()) {
    devSetPreciseLocationConsent(userId, parsed.consent);
    return { preciseLocationConsent: devGetPreciseLocationConsent(userId) };
  }

  await db
    .update(user)
    .set({ preciseLocationConsent: parsed.consent, updatedAt: new Date() })
    .where(eq(user.id, userId));
  return { preciseLocationConsent: parsed.consent };
}

/**
 * Fail-closed server-side read for any path that might use precise location:
 * a guest, missing user, or read error is always `false`.
 */
export async function getLocationConsentForUser(
  userId: string | null | undefined,
): Promise<boolean> {
  if (!userId) return false;
  try {
    const view = await getMyLocationConsent(userId);
    return view.preciseLocationConsent;
  } catch {
    return false;
  }
}
