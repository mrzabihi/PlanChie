/**
 * In-memory Plan store for LOCAL DEVELOPMENT when no database is available.
 *
 * Mirrors the auth dev-store: it is ONLY active when `isDevNoDbMode()` is true
 * (non-production + `AUTH_DEV_MODE=1`). Production always uses the real DB.
 *
 * The store lives on `globalThis` so it survives Next.js hot reloads within a
 * single dev process, and is discarded when the process exits. It holds only
 * the fields the UI needs — no money, no PII.
 */
import { isDevNoDbMode } from "../dev-mode";

export interface DevPlanLocation {
  venueName: string | null;
  addressBand: string | null;
}

export interface DevPlan {
  id: string;
  hostId: string;
  title: string;
  description: string | null;
  world: string | null;
  deliveryMode: "onsite" | "online" | "hybrid";
  visibility: "public" | "private";
  priceModel: "free" | "paid";
  joinPolicy: "open" | "approval" | "invite_only";
  hostModel: "individual" | "organizer" | "organization";
  status: string;
  capacity: number | null;
  seatsTaken: number;
  timezone: string;
  startsAt: string | null;
  endsAt: string | null;
  location: DevPlanLocation | null;
  publishedAt: string | null;
  createdAt: number;
  deletedAt: number | null;
}

export interface DevReport {
  id: string;
  reporterId: string | null;
  planId: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: number;
}

interface DevPlanStore {
  plans: Map<string, DevPlan>;
  reports: Map<string, DevReport>;
}

const globalForDevPlans = globalThis as unknown as { __planchieDevPlanStore?: DevPlanStore };

function store(): DevPlanStore {
  if (!globalForDevPlans.__planchieDevPlanStore) {
    globalForDevPlans.__planchieDevPlanStore = { plans: new Map(), reports: new Map() };
  }
  return globalForDevPlans.__planchieDevPlanStore;
}

/** True only in an explicit, non-production dev session. */
export function isDevPlanMode(): boolean {
  return isDevNoDbMode();
}

function devId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function devCreatePlan(
  input: Omit<
    DevPlan,
    | "id"
    | "seatsTaken"
    | "createdAt"
    | "deletedAt"
    | "publishedAt"
    | "timezone"
    | "startsAt"
    | "endsAt"
    | "location"
  > &
    Partial<Pick<DevPlan, "timezone" | "startsAt" | "endsAt" | "location">>,
): DevPlan {
  const plan: DevPlan = {
    timezone: "Asia/Tehran",
    startsAt: null,
    endsAt: null,
    location: null,
    ...input,
    id: devId("devplan"),
    seatsTaken: 0,
    publishedAt: null,
    createdAt: Date.now(),
    deletedAt: null,
  };
  store().plans.set(plan.id, plan);
  return plan;
}

/** All non-deleted plans hosted by a user, newest first. */
export function devListPlansByHost(hostId: string): DevPlan[] {
  return [...store().plans.values()]
    .filter((p) => p.hostId === hostId && p.deletedAt === null)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function devGetPlan(id: string): DevPlan | null {
  const p = store().plans.get(id);
  if (!p || p.deletedAt !== null) return null;
  return p;
}

export function devUpdatePlan(id: string, patch: Partial<DevPlan>): DevPlan | null {
  const p = store().plans.get(id);
  if (!p || p.deletedAt !== null) return null;
  Object.assign(p, patch);
  return p;
}

/**
 * Atomic conditional status transition (mirrors the DB conditional UPDATE).
 * Returns the plan only if `from` matched — the RC9 idempotency mechanism.
 */
export function devTransitionPlanStatus(
  id: string,
  from: string[],
  to: string,
  extra?: Partial<DevPlan>,
): DevPlan | null {
  const p = store().plans.get(id);
  if (!p || p.deletedAt !== null) return null;
  if (!from.includes(p.status)) return null;
  Object.assign(p, { status: to, ...extra });
  return p;
}

export function devCreateReport(
  input: Omit<DevReport, "id" | "status" | "createdAt">,
): DevReport {
  const report: DevReport = {
    ...input,
    id: devId("devreport"),
    status: "open",
    createdAt: Date.now(),
  };
  store().reports.set(report.id, report);
  return report;
}

export function devListReportsByPlan(planId: string): DevReport[] {
  return [...store().reports.values()]
    .filter((r) => r.planId === planId)
    .sort((a, b) => b.createdAt - a.createdAt);
}
