/**
 * Admin Control Center — platform overview readmodel.
 *
 * Aggregates the REAL dev/no-DB stores into the numbers the executive
 * dashboard renders. Every field is derived from an actual store row; when a
 * store is empty the count is 0 and the UI must say «داده‌ای ثبت نشده» rather
 * than invent a value. In production the same shape is produced from Postgres
 * by the DB-backed readmodel — the contract does not change.
 *
 * Pure aggregation over store reads; no I/O beyond the in-memory stores.
 */
import { isDevNoDbMode } from "../dev-mode";
import { devListUsers } from "../auth/dev-store";
import { devListAllPlans, devListPlansByStatus, devListPublishedPublic } from "../plan/dev-store";
import { devListChannels } from "../channel/dev-store";
import { devListAllInvites, devListAllGrants } from "../invite/dev-store";
import { devListAllStamps } from "../passport/dev-store";
import { devListAllIssuedStamps } from "../passport/issued-store";
import { devListRatings } from "../reputation/dev-store";

export interface CountByKey {
  key: string;
  count: number;
}

export interface OverviewKpis {
  /** Every account in the directory (all statuses) — agrees with the /users table total. */
  usersTotal: number;
  /** Accounts with status active. */
  usersActive: number;
  /** Accounts with status suspended. */
  usersSuspended: number;
  /** Accounts with status deleted. */
  usersDeleted: number;
  /** Registered users (status active) — kept for existing callers. */
  users: number;
  /** Users with role curator or admin. */
  staffUsers: number;
  /** Plans in any non-deleted state. */
  plans: number;
  /** Plans currently published (public + published). */
  publishedPlans: number;
  /** Plans awaiting editorial review. */
  pendingReviewPlans: number;
  /** Draft plans. */
  draftPlans: number;
  /** Groups (channels) not deleted. */
  groups: number;
  /** Invitations not cancelled. */
  activeInvites: number;
  /** Invitation grants issued and not revoked/expired. */
  activeGrants: number;
  /** Passport stamps issued. */
  passportStamps: number;
  /** Ratings submitted across all three identities. */
  ratings: number;
}

export interface OverviewSnapshot {
  asOf: string;
  /** False when the dev/no-DB stores are not active (production uses the DB path). */
  devMode: boolean;
  kpis: OverviewKpis;
  /** Plan status distribution (status → count), for the composition chart. */
  planStatus: CountByKey[];
  /** Plan world/category distribution, for the category chart. */
  planWorlds: CountByKey[];
  /** Free vs paid plan distribution. */
  planPricing: CountByKey[];
  /** Public vs private plan distribution. */
  planVisibility: CountByKey[];
  /** Rating counts split by the three independent identities. */
  ratingsByIdentity: CountByKey[];
  /** User role distribution. */
  userRoles: CountByKey[];
  /** Newest plans (by createdAt), for the recent-activity list. */
  recentPlans: Array<{ id: string; title: string; status: string; createdAt: number }>;
}

function tally(values: Array<string | null | undefined>): CountByKey[] {
  const map = new Map<string, number>();
  for (const v of values) {
    const key = v && v.trim() ? v : "نامشخص";
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Build the overview snapshot from the live stores. Returns an all-zero
 * snapshot (never throws) when dev mode is off, so the admin UI can render an
 * honest empty state instead of a 500.
 */
export function buildOverviewSnapshot(now: Date = new Date()): OverviewSnapshot {
  const devMode = isDevNoDbMode();
  const asOf = now.toISOString();

  if (!devMode) {
    return {
      asOf,
      devMode: false,
      kpis: {
        usersTotal: 0,
        usersActive: 0,
        usersSuspended: 0,
        usersDeleted: 0,
        users: 0,
        staffUsers: 0,
        plans: 0,
        publishedPlans: 0,
        pendingReviewPlans: 0,
        draftPlans: 0,
        groups: 0,
        activeInvites: 0,
        activeGrants: 0,
        passportStamps: 0,
        ratings: 0,
      },
      planStatus: [],
      planWorlds: [],
      planPricing: [],
      planVisibility: [],
      ratingsByIdentity: [],
      userRoles: [],
      recentPlans: [],
    };
  }

  const allUsers = devListUsers();
  const users = allUsers.filter((u) => u.status === "active");
  const draftPlans = devListPlansByStatus("draft");
  const pendingReviewPlans = devListPlansByStatus("pending_review");
  const publishedPlans = devListPublishedPublic();
  // The plan KPI must agree with the /plans table, which reads devListAllPlans()
  // (every non-deleted plan, all 11 statuses). Building the list from a subset
  // of status buckets silently dropped needs_revision / approved / rejected /
  // full / in_progress / archived and made the dashboard disagree with the table.
  const plans = devListAllPlans();

  const groups = devListChannels().filter((c) => c.deletedAt === null);
  const invites = devListAllInvites();
  const grants = devListAllGrants();
  // Real earned stamps live in the issued store; the demo ledger is a fallback
  // for the pre-attendance sample. Count both so the KPI reflects real activity.
  const stamps = [...devListAllIssuedStamps(), ...devListAllStamps()];
  const ratings = devListRatings();

  const nowMs = now.getTime();
  const activeInvites = invites.filter(
    (i) => i.status === "active" && (i.expiresAt === null || i.expiresAt > nowMs),
  );
  const activeGrants = grants.filter(
    (g) => g.revokedAt === null && g.expiresAt > nowMs,
  );

  const recentPlans = [...plans]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 8)
    .map((p) => ({ id: p.id, title: p.title, status: p.status, createdAt: p.createdAt }));

  return {
    asOf,
    devMode: true,
    kpis: {
      usersTotal: allUsers.length,
      usersActive: users.length,
      usersSuspended: allUsers.filter((u) => u.status === "suspended").length,
      usersDeleted: allUsers.filter((u) => u.status === "deleted").length,
      users: users.length,
      staffUsers: users.filter((u) => u.role === "curator" || u.role === "admin").length,
      plans: plans.length,
      publishedPlans: publishedPlans.length,
      pendingReviewPlans: pendingReviewPlans.length,
      draftPlans: draftPlans.length,
      groups: groups.length,
      activeInvites: activeInvites.length,
      activeGrants: activeGrants.length,
      passportStamps: stamps.length,
      ratings: ratings.length,
    },
    planStatus: tally(plans.map((p) => p.status)),
    planWorlds: tally(plans.map((p) => p.world)),
    planPricing: tally(plans.map((p) => p.priceModel)),
    planVisibility: tally(plans.map((p) => p.visibility)),
    ratingsByIdentity: tally(ratings.map((r) => r.identity)),
    userRoles: tally(users.map((u) => u.role)),
    recentPlans,
  };
}
