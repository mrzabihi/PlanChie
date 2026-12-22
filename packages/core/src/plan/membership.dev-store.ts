/**
 * In-memory Membership store for LOCAL DEVELOPMENT when no database is
 * available. Mirrors the `plan_membership` table closely enough for the
 * dual-role usecase (PS04): one active row per (plan, user, role).
 *
 * Only active when `isDevNoDbMode()` is true (non-production + AUTH_DEV_MODE=1).
 * Lives on `globalThis` so it survives hot reloads within one dev process.
 */
import { isDevNoDbMode } from "../dev-mode";

export type MembershipRole = "participant" | "co_host" | "host";

export interface DevMembership {
  id: string;
  planId: string;
  userId: string;
  role: MembershipRole;
  status: string;
  source: string;
  compedReason: string | null;
  orderId: string | null;
  joinedAt: number;
}

interface MembershipDevStore {
  memberships: Map<string, DevMembership>;
}

const globalForMembership = globalThis as unknown as {
  __planchieMembershipDevStore?: MembershipDevStore;
};

function store(): MembershipDevStore {
  if (!globalForMembership.__planchieMembershipDevStore) {
    globalForMembership.__planchieMembershipDevStore = { memberships: new Map() };
  }
  return globalForMembership.__planchieMembershipDevStore;
}

function devId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function isMembershipDevMode(): boolean {
  return isDevNoDbMode();
}

/** Statuses that free the (plan, user, role) slot — mirrors the partial index. */
export const MEMBERSHIP_INACTIVE_STATUSES: readonly string[] = [
  "cancelled",
  "refunded",
  "rejected",
  "withdrawn",
  "expired",
];
const INACTIVE_STATUSES = new Set(MEMBERSHIP_INACTIVE_STATUSES);

export function devFindActiveMembership(
  planId: string,
  userId: string,
  role: MembershipRole,
): DevMembership | null {
  for (const m of store().memberships.values()) {
    if (
      m.planId === planId &&
      m.userId === userId &&
      m.role === role &&
      !INACTIVE_STATUSES.has(m.status)
    ) {
      return m;
    }
  }
  return null;
}

export function devListMembershipsForUser(userId: string): DevMembership[] {
  return [...store().memberships.values()].filter((m) => m.userId === userId);
}

export function devListMembershipsForPlan(planId: string): DevMembership[] {
  return [...store().memberships.values()].filter((m) => m.planId === planId);
}

export function devInsertMembership(input: {
  planId: string;
  userId: string;
  role: MembershipRole;
  status: string;
  source: string;
  compedReason?: string | null;
  orderId?: string | null;
}): DevMembership {
  const row: DevMembership = {
    id: devId("mem"),
    planId: input.planId,
    userId: input.userId,
    role: input.role,
    status: input.status,
    source: input.source,
    compedReason: input.compedReason ?? null,
    orderId: input.orderId ?? null,
    joinedAt: Date.now(),
  };
  store().memberships.set(row.id, row);
  return row;
}

/** Test isolation: clear the in-memory membership store between cases. */
export function devResetMembershipStore(): void {
  store().memberships.clear();
}
