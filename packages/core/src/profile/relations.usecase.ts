/**
 * PR11 — social relations and saved plans.
 *
 * The «زندگی من» hub aggregates four lists the member owns:
 *
 *   1. Friends (`social_connection` status `accepted`).
 *   2. Friend requests — incoming (someone asked me) and outgoing (I asked).
 *   3. Groups I manage (`channel.owner_id`).
 *   4. Saved plans (`saved_item`).
 *
 * Rules:
 *   - Social connection is opt-in and mutual-consent (non-negotiable #11): a
 *     friendship exists only after the addressee accepts. A reverse pending
 *     request is treated as mutual consent and accepted.
 *   - Blocking cuts a relationship: a blocked pair can never be friends, can
 *     never send a request, and never appears in suggestions. Blocking also
 *     removes any existing connection between the pair.
 *   - Every read and write is owner-scoped: a caller only ever sees or changes
 *     their own lists. A foreign id resolves to 404 (no existence leak).
 *   - A saved plan must be visible to the saver: a private plan owned by
 *     someone else is not savable and is filtered out of the saved list.
 *
 * The dev store mirrors the production tables.
 */

import { and, desc, eq, isNull, ne, or } from "drizzle-orm";
import { z } from "zod";
import { Errors } from "@planchie/shared";
import {
  db,
  plan as planTable,
  savedItem as savedItemTable,
  socialConnection as socialConnectionTable,
  user,
  userProfile,
} from "@planchie/db";
import { devGetUser, devListUsers } from "../auth/dev-store";
import { listMyGroups, type ChannelSummary } from "../channel/usecase";
import { devGetPlan, isDevPlanMode } from "../plan/dev-store";
import { getBlockedIdsForUser, isBlockedBy } from "./blocking.usecase";
import {
  devCreateSocialConnection,
  devDeleteSocialConnection,
  devGetProfile,
  devGetSocialConnection,
  devGetVisibility,
  devIsBlocked,
  devListSavedItems,
  devListSocialConnectionsFor,
  devSaveItem,
  devUnsaveItem,
  devUpdateSocialConnection,
  isDevProfileMode,
  type DevSocialConnection,
} from "./dev-store";
import { applyIdentityVisibility } from "./visibility";
import { visibilityFromColumns } from "./visibility.usecase";

export interface PersonView {
  userId: string;
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
}

export interface FriendView extends PersonView {
  since: string;
}

export interface FriendRequestView extends PersonView {
  requestedAt: string;
}

export interface SavedPlanView {
  planId: string;
  title: string;
  status: string;
  visibility: string;
  savedAt: string;
}

export interface RelationsOverview {
  friends: FriendView[];
  incomingRequests: FriendRequestView[];
  outgoingRequests: FriendRequestView[];
  ownedGroups: ChannelSummary[];
  savedItems: SavedPlanView[];
  suggestions: PersonView[];
}

const targetIdSchema = z.string().trim().min(1).max(128);

export const friendTargetInput = z.object({
  userId: targetIdSchema,
});

export const respondFriendRequestInput = z.object({
  userId: targetIdSchema,
  action: z.enum(["accept", "decline"]),
});

export const savePlanInput = z.object({
  planId: targetIdSchema,
});

function toIso(value: Date | number): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

/**
 * Resolve a user's public display fields for a relation card. The ST02
 * per-field visibility policy is applied server-side — a private field comes
 * back as null.
 */
async function resolvePublicIdentity(userId: string): Promise<PersonView> {
  if (isDevProfileMode()) {
    const u = devGetUser(userId);
    const p = devGetProfile(userId);
    const name =
      [p?.firstNameFa, p?.lastNameFa].filter(Boolean).join(" ").trim() ||
      u?.displayName ||
      null;
    const view = applyIdentityVisibility(
      { displayName: name, handle: u?.handle ?? null, avatarUrl: p?.avatarUrl ?? null },
      devGetVisibility(userId),
      "other",
    );
    return { userId, ...view };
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
  if (!row) return { userId, displayName: null, handle: null, avatarUrl: null };
  const name =
    [row.firstNameFa, row.lastNameFa].filter(Boolean).join(" ").trim() ||
    row.displayName ||
    null;
  const view = applyIdentityVisibility(
    { displayName: name, handle: row.handle, avatarUrl: row.avatarUrl },
    visibilityFromColumns(row),
    "other",
  );
  return { userId, ...view };
}

/** Is either side blocked by the other? */
async function blockedEitherWay(a: string, b: string): Promise<boolean> {
  if (isDevProfileMode()) {
    return devIsBlocked(a, b) || devIsBlocked(b, a);
  }
  return (await isBlockedBy(a, b)) || (await isBlockedBy(b, a));
}

/**
 * Send a friend request. Mutual consent: if the other side already has a
 * pending request to the caller, the connection is accepted immediately.
 * Blocked pairs are rejected. Idempotent for the same direction.
 */
export async function sendFriendRequest(
  requesterId: string,
  input: z.input<typeof friendTargetInput>,
): Promise<{ status: "pending" | "accepted" }> {
  if (!requesterId) throw Errors.forbidden();
  const parsed = friendTargetInput.parse(input);
  const addresseeId = parsed.userId;
  if (addresseeId === requesterId) throw Errors.invalid("نمی‌توانی به خودت درخواست دوستی بدهی");

  if (isDevProfileMode()) {
    if (!devGetUser(addresseeId)) throw Errors.notFound("کاربر");
    if (await blockedEitherWay(requesterId, addresseeId)) {
      throw Errors.invalid("به این کاربر نمی‌توانی درخواست دوستی بدهی");
    }
    const existing = devGetSocialConnection(requesterId, addresseeId);
    if (existing) {
      if (existing.status === "accepted") return { status: "accepted" };
      if (existing.status === "pending") {
        if (existing.requesterId === requesterId) return { status: "pending" };
        // Reverse pending request → mutual consent → accept.
        devUpdateSocialConnection(requesterId, addresseeId, "accepted");
        return { status: "accepted" };
      }
      // Declined before: allow a fresh request.
      devDeleteSocialConnection(requesterId, addresseeId);
    }
    devCreateSocialConnection(requesterId, addresseeId);
    return { status: "pending" };
  }

  const [target] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, addresseeId))
    .limit(1);
  if (!target) throw Errors.notFound("کاربر");
  if (await blockedEitherWay(requesterId, addresseeId)) {
    throw Errors.invalid("به این کاربر نمی‌توانی درخواست دوستی بدهی");
  }

  const [existing] = await db
    .select()
    .from(socialConnectionTable)
    .where(
      or(
        and(
          eq(socialConnectionTable.requesterId, requesterId),
          eq(socialConnectionTable.addresseeId, addresseeId),
        ),
        and(
          eq(socialConnectionTable.requesterId, addresseeId),
          eq(socialConnectionTable.addresseeId, requesterId),
        ),
      ),
    )
    .limit(1);

  if (existing) {
    if (existing.status === "accepted") return { status: "accepted" };
    if (existing.status === "pending") {
      if (existing.requesterId === requesterId) return { status: "pending" };
      await db
        .update(socialConnectionTable)
        .set({ status: "accepted", respondedAt: new Date() })
        .where(eq(socialConnectionTable.id, existing.id));
      return { status: "accepted" };
    }
    await db.delete(socialConnectionTable).where(eq(socialConnectionTable.id, existing.id));
  }

  await db.insert(socialConnectionTable).values({ requesterId, addresseeId });
  return { status: "pending" };
}

/**
 * Respond to an incoming friend request. Only the addressee of a pending
 * request may respond; anyone else gets 404 (no existence leak).
 */
export async function respondToFriendRequest(
  userId: string,
  input: z.input<typeof respondFriendRequestInput>,
): Promise<{ status: "accepted" | "declined" }> {
  if (!userId) throw Errors.forbidden();
  const parsed = respondFriendRequestInput.parse(input);
  const requesterId = parsed.userId;
  const nextStatus = parsed.action === "accept" ? "accepted" : "declined";

  if (isDevProfileMode()) {
    const existing = devGetSocialConnection(userId, requesterId);
    if (
      !existing ||
      existing.status !== "pending" ||
      existing.addresseeId !== userId ||
      existing.requesterId !== requesterId
    ) {
      throw Errors.notFound("درخواست دوستی");
    }
    devUpdateSocialConnection(userId, requesterId, nextStatus);
    return { status: nextStatus };
  }

  const [existing] = await db
    .select()
    .from(socialConnectionTable)
    .where(
      and(
        eq(socialConnectionTable.requesterId, requesterId),
        eq(socialConnectionTable.addresseeId, userId),
        eq(socialConnectionTable.status, "pending"),
      ),
    )
    .limit(1);
  if (!existing) throw Errors.notFound("درخواست دوستی");

  await db
    .update(socialConnectionTable)
    .set({ status: nextStatus, respondedAt: new Date() })
    .where(eq(socialConnectionTable.id, existing.id));
  return { status: nextStatus };
}

/**
 * Remove a friend, cancel an outgoing request, or dismiss a declined row.
 * Hard delete of the connection; idempotent.
 */
export async function removeFriend(
  userId: string,
  input: z.input<typeof friendTargetInput>,
): Promise<{ removed: true }> {
  if (!userId) throw Errors.forbidden();
  const parsed = friendTargetInput.parse(input);
  const otherId = parsed.userId;

  if (isDevProfileMode()) {
    devDeleteSocialConnection(userId, otherId);
    return { removed: true };
  }

  await db
    .delete(socialConnectionTable)
    .where(
      or(
        and(
          eq(socialConnectionTable.requesterId, userId),
          eq(socialConnectionTable.addresseeId, otherId),
        ),
        and(
          eq(socialConnectionTable.requesterId, otherId),
          eq(socialConnectionTable.addresseeId, userId),
        ),
      ),
    );
  return { removed: true };
}

/** The owner's accepted friends, newest first. Blocked users are excluded. */
export async function listMyFriends(userId: string): Promise<FriendView[]> {
  if (!userId) throw Errors.forbidden();

  if (isDevProfileMode()) {
    const rows = devListSocialConnectionsFor(userId).filter(
      (c) =>
        c.status === "accepted" &&
        !devIsBlocked(userId, c.requesterId === userId ? c.addresseeId : c.requesterId) &&
        !devIsBlocked(c.requesterId === userId ? c.addresseeId : c.requesterId, userId),
    );
    return Promise.all(
      rows.map(async (c) => {
        const otherId = c.requesterId === userId ? c.addresseeId : c.requesterId;
        return { ...(await resolvePublicIdentity(otherId)), since: toIso(c.respondedAt ?? c.createdAt) };
      }),
    );
  }

  const rows = await db
    .select()
    .from(socialConnectionTable)
    .where(
      and(
        eq(socialConnectionTable.status, "accepted"),
        or(
          eq(socialConnectionTable.requesterId, userId),
          eq(socialConnectionTable.addresseeId, userId),
        ),
      ),
    )
    .orderBy(desc(socialConnectionTable.createdAt));

  const out: FriendView[] = [];
  for (const c of rows) {
    const otherId = c.requesterId === userId ? c.addresseeId : c.requesterId;
    if (await blockedEitherWay(userId, otherId)) continue;
    out.push({
      ...(await resolvePublicIdentity(otherId)),
      since: toIso(c.respondedAt ?? c.createdAt),
    });
  }
  return out;
}

/** Pending friend requests, split into incoming and outgoing. */
export async function listMyFriendRequests(
  userId: string,
): Promise<{ incoming: FriendRequestView[]; outgoing: FriendRequestView[] }> {
  if (!userId) throw Errors.forbidden();

  if (isDevProfileMode()) {
    const pending = devListSocialConnectionsFor(userId).filter((c) => c.status === "pending");
    const incoming: FriendRequestView[] = [];
    const outgoing: FriendRequestView[] = [];
    for (const c of pending) {
      if (c.addresseeId === userId) {
        if (devIsBlocked(userId, c.requesterId) || devIsBlocked(c.requesterId, userId)) continue;
        incoming.push({
          ...(await resolvePublicIdentity(c.requesterId)),
          requestedAt: toIso(c.createdAt),
        });
      } else {
        if (devIsBlocked(userId, c.addresseeId) || devIsBlocked(c.addresseeId, userId)) continue;
        outgoing.push({
          ...(await resolvePublicIdentity(c.addresseeId)),
          requestedAt: toIso(c.createdAt),
        });
      }
    }
    return { incoming, outgoing };
  }

  const rows = await db
    .select()
    .from(socialConnectionTable)
    .where(
      and(
        eq(socialConnectionTable.status, "pending"),
        or(
          eq(socialConnectionTable.requesterId, userId),
          eq(socialConnectionTable.addresseeId, userId),
        ),
      ),
    )
    .orderBy(desc(socialConnectionTable.createdAt));

  const incoming: FriendRequestView[] = [];
  const outgoing: FriendRequestView[] = [];
  for (const c of rows) {
    const otherId = c.requesterId === userId ? c.addresseeId : c.requesterId;
    if (await blockedEitherWay(userId, otherId)) continue;
    const view = { ...(await resolvePublicIdentity(otherId)), requestedAt: toIso(c.createdAt) };
    if (c.addresseeId === userId) incoming.push(view);
    else outgoing.push(view);
  }
  return { incoming, outgoing };
}

/**
 * Save a plan for the owner. The plan must exist and be visible to the saver:
 * a private plan owned by someone else resolves to 404 (no existence leak).
 * Idempotent.
 */
export async function savePlan(
  ownerId: string,
  input: z.input<typeof savePlanInput>,
): Promise<{ saved: true }> {
  if (!ownerId) throw Errors.forbidden();
  const parsed = savePlanInput.parse(input);
  const planId = parsed.planId;

  if (isDevPlanMode()) {
    const p = devGetPlan(planId);
    if (!p || p.deletedAt !== null) throw Errors.notFound("پلن");
    if (p.visibility !== "public" && p.hostId !== ownerId) throw Errors.notFound("پلن");
    devSaveItem(ownerId, planId);
    return { saved: true };
  }

  const [row] = await db
    .select({ id: planTable.id, hostId: planTable.hostId, visibility: planTable.visibility })
    .from(planTable)
    .where(and(eq(planTable.id, planId), isNull(planTable.deletedAt)))
    .limit(1);
  if (!row) throw Errors.notFound("پلن");
  if (row.visibility !== "public" && row.hostId !== ownerId) throw Errors.notFound("پلن");

  await db
    .insert(savedItemTable)
    .values({ ownerId, planId })
    .onConflictDoNothing({ target: [savedItemTable.ownerId, savedItemTable.planId] });
  return { saved: true };
}

/** Unsave a plan. Hard delete; idempotent. */
export async function unsavePlan(
  ownerId: string,
  input: z.input<typeof savePlanInput>,
): Promise<{ unsaved: true }> {
  if (!ownerId) throw Errors.forbidden();
  const parsed = savePlanInput.parse(input);
  const planId = parsed.planId;

  if (isDevPlanMode()) {
    devUnsaveItem(ownerId, planId);
    return { unsaved: true };
  }

  await db
    .delete(savedItemTable)
    .where(and(eq(savedItemTable.ownerId, ownerId), eq(savedItemTable.planId, planId)));
  return { unsaved: true };
}

/** Is this plan saved by the owner? */
export async function isPlanSaved(ownerId: string, planId: string): Promise<boolean> {
  if (!ownerId || !planId) return false;
  if (isDevPlanMode()) {
    return devListSavedItems(ownerId).some((s) => s.planId === planId);
  }
  const [row] = await db
    .select({ id: savedItemTable.id })
    .from(savedItemTable)
    .where(and(eq(savedItemTable.ownerId, ownerId), eq(savedItemTable.planId, planId)))
    .limit(1);
  return Boolean(row);
}

/**
 * The owner's saved plans, newest first. A plan that was deleted or became
 * private (and is not owned by the saver) is filtered out.
 */
export async function listMySavedItems(ownerId: string): Promise<SavedPlanView[]> {
  if (!ownerId) throw Errors.forbidden();

  if (isDevPlanMode()) {
    const out: SavedPlanView[] = [];
    for (const s of devListSavedItems(ownerId)) {
      const p = devGetPlan(s.planId);
      if (!p || p.deletedAt !== null) continue;
      if (p.visibility !== "public" && p.hostId !== ownerId) continue;
      out.push({
        planId: p.id,
        title: p.title,
        status: p.status,
        visibility: p.visibility,
        savedAt: toIso(s.createdAt),
      });
    }
    return out;
  }

  const rows = await db
    .select({
      planId: savedItemTable.planId,
      savedAt: savedItemTable.createdAt,
      title: planTable.title,
      status: planTable.status,
      visibility: planTable.visibility,
      hostId: planTable.hostId,
    })
    .from(savedItemTable)
    .innerJoin(planTable, eq(planTable.id, savedItemTable.planId))
    .where(and(eq(savedItemTable.ownerId, ownerId), isNull(planTable.deletedAt)))
    .orderBy(desc(savedItemTable.createdAt));

  return rows
    .filter((r) => r.visibility === "public" || r.hostId === ownerId)
    .map((r) => ({
      planId: r.planId,
      title: r.title,
      status: r.status,
      visibility: r.visibility,
      savedAt: toIso(r.savedAt),
    }));
}

/**
 * People the owner may want to connect with: active accounts that are not
 * the owner, not blocked either way, and not already a friend or pending.
 * At most `limit` rows.
 */
export async function listConnectionSuggestions(
  userId: string,
  limit = 5,
): Promise<PersonView[]> {
  if (!userId) throw Errors.forbidden();
  const max = Math.min(Math.max(limit, 1), 20);

  if (isDevProfileMode()) {
    const connections = devListSocialConnectionsFor(userId);
    const excluded = new Set<string>([userId]);
    for (const c of connections) {
      if (c.status === "accepted" || c.status === "pending") {
        excluded.add(c.requesterId === userId ? c.addresseeId : c.requesterId);
      }
    }
    const out: PersonView[] = [];
    for (const u of devListUsers()) {
      if (u.status !== "active") continue;
      if (excluded.has(u.id)) continue;
      if (devIsBlocked(userId, u.id) || devIsBlocked(u.id, userId)) continue;
      out.push(await resolvePublicIdentity(u.id));
      if (out.length >= max) break;
    }
    return out;
  }

  const connections = await db
    .select()
    .from(socialConnectionTable)
    .where(
      or(
        eq(socialConnectionTable.requesterId, userId),
        eq(socialConnectionTable.addresseeId, userId),
      ),
    );
  const excluded = new Set<string>([userId]);
  for (const c of connections) {
    if (c.status === "accepted" || c.status === "pending") {
      excluded.add(c.requesterId === userId ? c.addresseeId : c.requesterId);
    }
  }
  for (const id of await getBlockedIdsForUser(userId)) excluded.add(id);

  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.status, "active"), ne(user.id, userId)))
    .limit(max + excluded.size + 10);

  const out: PersonView[] = [];
  for (const r of rows) {
    if (excluded.has(r.id)) continue;
    if (await blockedEitherWay(userId, r.id)) continue;
    out.push(await resolvePublicIdentity(r.id));
    if (out.length >= max) break;
  }
  return out;
}

/**
 * The aggregate «روابط من» overview for the «زندگی من» hub: friends, incoming
 * and outgoing requests, owned groups, saved plans, and suggestions. Blocked
 * users are excluded from every list.
 */
export async function getMyRelationsOverview(userId: string): Promise<RelationsOverview> {
  if (!userId) throw Errors.forbidden();
  const [friends, requests, ownedGroups, savedItems, suggestions] = await Promise.all([
    listMyFriends(userId),
    listMyFriendRequests(userId),
    listMyGroups({ userId }),
    listMySavedItems(userId),
    listConnectionSuggestions(userId, 5),
  ]);
  return {
    friends,
    incomingRequests: requests.incoming,
    outgoingRequests: requests.outgoing,
    ownedGroups,
    savedItems,
    suggestions,
  };
}

/** Re-exported for callers that need the raw connection row shape. */
export type { DevSocialConnection };
