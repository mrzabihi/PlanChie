/**
 * In-memory Plan store for LOCAL DEVELOPMENT when no database is available.
 *
 * Mirrors the auth dev-store: it is ONLY active when `isDevNoDbMode()` is true
 * (non-production + `AUTH_DEV_MODE=1`). Production always uses the real DB.
 *
 * The store lives on `globalThis` so it survives Next.js hot reloads within a
 * single dev process, and is discarded when the process exits. It holds only
 * the fields the R1 UI needs — no money, no PII.
 */
import { isDevNoDbMode } from "../dev-mode";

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
  createdAt: number;
  deletedAt: number | null;
}

interface DevPlanStore {
  plans: Map<string, DevPlan>;
}

const globalForDevPlans = globalThis as unknown as { __planchieDevPlanStore?: DevPlanStore };

function store(): DevPlanStore {
  if (!globalForDevPlans.__planchieDevPlanStore) {
    globalForDevPlans.__planchieDevPlanStore = { plans: new Map() };
  }
  return globalForDevPlans.__planchieDevPlanStore;
}

/** True only in an explicit, non-production dev session. */
export function isDevPlanMode(): boolean {
  return isDevNoDbMode();
}

function devPlanId(): string {
  return `devplan_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function devCreatePlan(input: Omit<DevPlan, "id" | "seatsTaken" | "createdAt" | "deletedAt">): DevPlan {
  const plan: DevPlan = {
    ...input,
    id: devPlanId(),
    seatsTaken: 0,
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
