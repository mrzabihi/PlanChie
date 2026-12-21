import { and, eq, ilike, isNull, or, sql } from "drizzle-orm";
import { db, planCollaborator, user, userProfile } from "@planchie/db";
import { Errors } from "@planchie/shared";
import { normalizeForSearch } from "../search/normalize-search";
import { getPlan } from "./get-plan.usecase";
import {
  devAddCollaborator,
  devFindCollaborator,
  devListCollaborators,
  devRemoveCollaborator,
  devUpdateCollaborator,
  isDevCollaboratorMode,
} from "./collaborator.dev-store";
import { devGetUser, devListUsers } from "../auth/dev-store";
import { devGetProfile, devGetVisibility, devIsBlocked } from "../profile/dev-store";
import { getBlockedIdsForUser } from "../profile/blocking.usecase";
import { applyIdentityVisibility, searchableIdentityFields } from "../profile/visibility";
import { visibilityFromColumns } from "../profile/visibility.usecase";

/**
 * Plan collaborators — «با چه کسانی» (gap G2).
 *
 * A co-organizer is a REAL account the host adds to a plan with a role. This is
 * separate from `planMembership` (participants who attend): a collaborator helps
 * RUN the plan. The host themselves is `plan.host_id`, never a collaborator row.
 *
 * Authorization: only the plan's host may add, change, or remove collaborators.
 * Every mutation re-reads the plan and checks `hostId === actorId` — the plan id
 * in the URL is never trusted on its own.
 */

export const COLLABORATOR_ROLES = ["co_host", "assistant", "sponsor"] as const;
export type CollaboratorRole = (typeof COLLABORATOR_ROLES)[number];

export const COLLABORATOR_ROLE_LABEL: Record<CollaboratorRole, string> = {
  co_host: "هم‌میزبان",
  assistant: "دستیار",
  sponsor: "حامی",
};

export interface CollaboratorView {
  id: string;
  userId: string;
  role: CollaboratorRole;
  status: "invited" | "accepted" | "declined" | "removed";
  /** Public display name (never phone/email). */
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
}

export interface PersonSearchResult {
  userId: string;
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
}

function isRole(v: unknown): v is CollaboratorRole {
  return typeof v === "string" && (COLLABORATOR_ROLES as readonly string[]).includes(v);
}

/**
 * Resolve a user's public display fields (name/handle/avatar) for a card.
 *
 * ST02: the owner's per-field visibility policy is applied HERE, server-side,
 * before the value is returned. A field set to `private` comes back as `null`
 * — it never reaches the caller's HTML or API response.
 */
async function resolvePublicIdentity(
  userId: string,
): Promise<{ displayName: string | null; handle: string | null; avatarUrl: string | null }> {
  if (isDevCollaboratorMode()) {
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
 * Search real, active accounts by @handle or display name. Excludes the caller
 * (you cannot add yourself) and anyone already on the plan. Returns at most
 * `limit` rows. Never returns phone/email.
 *
 * ST02: a field the owner marked `private` is neither matched against the
 * query nor returned. A user who hides both name and handle is not
 * discoverable at all.
 */
export async function searchPeople(
  query: string,
  opts: { excludeUserIds?: readonly string[]; limit?: number; viewerId?: string } = {},
): Promise<PersonSearchResult[]> {
  const q = normalizeForSearch(query);
  if (q.length < 2) return [];
  const limit = Math.min(Math.max(opts.limit ?? 8, 1), 20);
  const exclude = new Set(opts.excludeUserIds ?? []);
  // ST09: a user the viewer has blocked never appears in their people search.
  // Fail closed: if the block list cannot be read, the search throws (500)
  // rather than leaking a blocked account.
  const blockedIds = await getBlockedIdsForUser(opts.viewerId);
  for (const id of blockedIds) exclude.add(id);

  if (isDevCollaboratorMode()) {
    const out: PersonSearchResult[] = [];
    for (const u of devListUsers()) {
      if (u.status !== "active") continue;
      if (exclude.has(u.id)) continue;
      if (opts.viewerId && devIsBlocked(opts.viewerId, u.id)) continue;
      const p = devGetProfile(u.id);
      const visibility = devGetVisibility(u.id);
      const searchable = searchableIdentityFields(visibility);
      if (!searchable.name && !searchable.handle) continue;
      const name =
        [p?.firstNameFa, p?.lastNameFa].filter(Boolean).join(" ").trim() ||
        u.displayName ||
        "";
      const handle = u.handle ?? "";
      const hay = normalizeForSearch(
        `${searchable.name ? name : ""} ${searchable.handle ? handle : ""}`,
      );
      if (!hay.includes(q)) continue;
      const view = applyIdentityVisibility(
        { displayName: name || null, handle: u.handle, avatarUrl: p?.avatarUrl ?? null },
        visibility,
        "other",
      );
      out.push({ userId: u.id, ...view });
      if (out.length >= limit) break;
    }
    return out;
  }

  const like = `%${q}%`;
  // A NULL visibility column means the user has no profile row yet → the
  // privacy-first default applies (name/handle public), so NULL is treated as
  // public for the two searchable fields.
  const handlePublic = or(
    isNull(userProfile.handleVisibility),
    eq(userProfile.handleVisibility, "public"),
  );
  const namePublic = or(
    isNull(userProfile.nameVisibility),
    eq(userProfile.nameVisibility, "public"),
  );
  const rows = await db
    .select({
      userId: user.id,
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
    .where(
      and(
        eq(user.status, "active"),
        or(
          and(handlePublic, ilike(user.handle, like)),
          and(
            namePublic,
            or(
              ilike(user.nameNormal, like),
              ilike(userProfile.firstNameFa, like),
              ilike(userProfile.lastNameFa, like),
            ),
          ),
        ),
      ),
    )
    .limit(limit + exclude.size);

  const out: PersonSearchResult[] = [];
  for (const r of rows) {
    if (exclude.has(r.userId)) continue;
    const name =
      [r.firstNameFa, r.lastNameFa].filter(Boolean).join(" ").trim() ||
      r.displayName ||
      null;
    const view = applyIdentityVisibility(
      { displayName: name, handle: r.handle, avatarUrl: r.avatarUrl },
      visibilityFromColumns(r),
      "other",
    );
    out.push({ userId: r.userId, ...view });
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * List a plan's collaborators (host view).
 *
 * SE01 — horizontal access control: only the plan's host (or an admin) may
 * read the collaborator list. A foreign plan id is rejected with FORBIDDEN
 * before any row is read, so a signed-in stranger cannot enumerate who helps
 * run someone else's plan (including private/draft plans).
 */
export async function listCollaborators(
  planId: string,
  actor: { userId: string; role?: string },
): Promise<CollaboratorView[]> {
  await assertHost(planId, actor.userId, actor.role);
  if (isDevCollaboratorMode()) {
    const rows = devListCollaborators(planId);
    return Promise.all(
      rows.map(async (r) => ({
        id: r.id,
        userId: r.userId,
        role: r.role,
        status: r.status,
        ...(await resolvePublicIdentity(r.userId)),
      })),
    );
  }
  const rows = await db
    .select()
    .from(planCollaborator)
    .where(eq(planCollaborator.planId, planId))
    .orderBy(planCollaborator.createdAt);
  return Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      userId: r.userId,
      role: r.role as CollaboratorRole,
      status: r.status as CollaboratorView["status"],
      ...(await resolvePublicIdentity(r.userId)),
    })),
  );
}

/**
 * Assert the actor is the plan's host (or an admin); throws forbidden otherwise.
 * SE01 — the plan id in the URL is never trusted on its own.
 */
async function assertHost(planId: string, actorId: string, role?: string): Promise<void> {
  const plan = await getPlan(planId);
  if (!plan) throw Errors.notFound("پلن");
  if (plan.hostId !== actorId && role !== "admin") throw Errors.forbidden();
}

/**
 * Add a real account as a collaborator. Host-only. Idempotent on (plan, user):
 * re-adding an existing collaborator updates their role instead of duplicating.
 */
export async function addCollaborator(
  planId: string,
  targetUserId: string,
  role: CollaboratorRole,
  actorId: string,
): Promise<CollaboratorView> {
  if (!isRole(role)) throw Errors.invalid("نقش نامعتبر است");
  await assertHost(planId, actorId);
  if (targetUserId === actorId) throw Errors.invalid("خودت نمی‌توانی هم‌میزبان باشی");

  // The target must be a real, active account.
  if (isDevCollaboratorMode()) {
    const u = devGetUser(targetUserId);
    if (!u || u.status !== "active") throw Errors.notFound("کاربر");
    const existing = devFindCollaborator(planId, targetUserId);
    const row = existing
      ? devUpdateCollaborator(planId, targetUserId, { role, status: "invited" })
      : devAddCollaborator({ planId, userId: targetUserId, role, addedBy: actorId });
    if (!row) throw Errors.notFound("همکار");
    return {
      id: row.id,
      userId: row.userId,
      role: row.role,
      status: row.status,
      ...(await resolvePublicIdentity(row.userId)),
    };
  }

  const [target] = await db
    .select({ id: user.id, status: user.status })
    .from(user)
    .where(eq(user.id, targetUserId))
    .limit(1);
  if (!target || target.status !== "active") throw Errors.notFound("کاربر");

  const [row] = await db
    .insert(planCollaborator)
    .values({ planId, userId: targetUserId, role, addedBy: actorId, status: "invited" })
    .onConflictDoUpdate({
      target: [planCollaborator.planId, planCollaborator.userId],
      set: { role, status: "invited", updatedAt: sql`now()` },
    })
    .returning();
  if (!row) throw Errors.notFound("همکار");
  return {
    id: row.id,
    userId: row.userId,
    role: row.role as CollaboratorRole,
    status: row.status as CollaboratorView["status"],
    ...(await resolvePublicIdentity(row.userId)),
  };
}

/** Change a collaborator's role. Host-only. */
export async function setCollaboratorRole(
  planId: string,
  targetUserId: string,
  role: CollaboratorRole,
  actorId: string,
): Promise<CollaboratorView> {
  if (!isRole(role)) throw Errors.invalid("نقش نامعتبر است");
  await assertHost(planId, actorId);

  if (isDevCollaboratorMode()) {
    const row = devUpdateCollaborator(planId, targetUserId, { role });
    if (!row) throw Errors.notFound("همکار");
    return {
      id: row.id,
      userId: row.userId,
      role: row.role,
      status: row.status,
      ...(await resolvePublicIdentity(row.userId)),
    };
  }

  const [row] = await db
    .update(planCollaborator)
    .set({ role, updatedAt: sql`now()` })
    .where(
      and(eq(planCollaborator.planId, planId), eq(planCollaborator.userId, targetUserId)),
    )
    .returning();
  if (!row) throw Errors.notFound("همکار");
  return {
    id: row.id,
    userId: row.userId,
    role: row.role as CollaboratorRole,
    status: row.status as CollaboratorView["status"],
    ...(await resolvePublicIdentity(row.userId)),
  };
}

/** Remove a collaborator. Host-only. */
export async function removeCollaborator(
  planId: string,
  targetUserId: string,
  actorId: string,
): Promise<void> {
  await assertHost(planId, actorId);

  if (isDevCollaboratorMode()) {
    if (!devRemoveCollaborator(planId, targetUserId)) throw Errors.notFound("همکار");
    return;
  }
  const deleted = await db
    .delete(planCollaborator)
    .where(
      and(eq(planCollaborator.planId, planId), eq(planCollaborator.userId, targetUserId)),
    )
    .returning({ id: planCollaborator.id });
  if (deleted.length === 0) throw Errors.notFound("همکار");
}
