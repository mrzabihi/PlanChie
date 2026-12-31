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
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ArtChoice } from "../artwork/types";
import { isDevNoDbMode } from "../dev-mode";

export interface DevPlanLocation {
  venueName: string | null;
  addressBand: string | null;
  /** Exact address — hidden from unauthorized viewers until `addressRevealAt`. */
  addressExact?: string | null;
  /** ISO instant the exact address becomes visible; null = reveal at start. */
  addressRevealAt?: string | null;
  /** Discovery (TD): optional approximate coords for place-bound dev plans. */
  lat?: number | null;
  lng?: number | null;
  city?: string | null;
}

export interface DevPlan {
  id: string;
  hostId: string;
  title: string;
  description: string | null;
  world: string | null;
  deliveryMode: "onsite" | "online" | "hybrid";
  visibility: "public" | "private" | "confidential";
  priceModel: "free" | "paid";
  joinPolicy: "open" | "approval" | "invite_only";
  hostModel: "individual" | "organizer" | "organization";
  timing: "moment" | "schedule";
  scope: "self" | "group" | "community" | "tribe";
  status: string;
  capacity: number | null;
  seatsTaken: number;
  timezone: string;
  startsAt: string | null;
  endsAt: string | null;
  location: DevPlanLocation | null;
  /** Online/hybrid meeting or broadcast link — hidden until `meetingLinkRevealAt`. */
  meetingLink: string | null;
  /** ISO instant the meeting link becomes visible; null = reveal at start. */
  meetingLinkRevealAt: string | null;
  /** Age & physical policy (owner directive 2026-12-13). */
  ageMin: number | null;
  ageMax: number | null;
  requiresGuardian: boolean;
  physicalLevel: "easy" | "moderate" | "hard" | "extreme" | null;
  /**
   * Magazine attribution: the id of the article this plan was created from
   * («با این ایده پلن بساز»), or null. Drives the conversion events.
   */
  sourceArticleId: string | null;
  /** Sticker artwork (J1): explicit cover choice, or null for auto. */
  artChoice: ArtChoice | null;
  /** Price in integer Rial (IRR minor unit); null = no price set yet. */
  amount: number | null;
  currency: "IRR";
  /** Wizard resume: last reached step (0–4), or null = start at step 0. */
  draftStep: number | null;
  publishedAt: string | null;
  /** Editorial review (#30): latest curator feedback on needs_revision. */
  reviewNote: string | null;
  createdAt: number;
  deletedAt: number | null;
  /**
   * Provenance of an imported fixture (directive §4): the source system
   * ("planchie-demo") and a stable key `${env}:${source}:${externalId}`.
   * Null for records created through the product. The stable key — never the
   * title — is what makes re-import idempotent.
   */
  source: string | null;
  sourceKey: string | null;
  /** True for imported sample data — drives the honest «نمونه» badge. */
  demo: boolean;
  /** Set when an admin edits the record; re-import must not overwrite it. */
  adminEditedAt: number | null;
  /**
   * Optimistic-concurrency version (directive §6). Starts at 1 and increments
   * on every mutation. An admin PATCH must send the version it read; a stale
   * version is a 409 conflict, never a silent overwrite.
   */
  version: number;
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

/**
 * Dev-only persistence file (mirrors the admin dev-store). Resolved lazily so
 * tests (NODE_ENV=test) never touch disk. `PLANCHIE_PLAN_DEV_STORE` overrides
 * the filename; the default is gitignored.
 *
 * Why: an admin edit or a soft-delete must survive a dev-server restart
 * (directive T02/T03). Without this the in-memory store is wiped on restart
 * and a re-seed would resurrect deleted fixtures.
 */
const PERSIST_FILE = process.env.PLANCHIE_PLAN_DEV_STORE || ".planchie-plan-dev.json";

function persistenceEnabled(): boolean {
  return isDevNoDbMode() && process.env.NODE_ENV !== "test";
}

interface PersistedPlanShape {
  plans: DevPlan[];
  reports: DevReport[];
}

function loadPersistedPlans(): Partial<PersistedPlanShape> {
  if (!persistenceEnabled()) return {};
  try {
    const path = join(process.cwd(), PERSIST_FILE);
    if (!existsSync(path)) return {};
    const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<PersistedPlanShape>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function persist(): void {
  if (!persistenceEnabled()) return;
  const s = globalForDevPlans.__planchieDevPlanStore;
  if (!s) return;
  try {
    const shape: PersistedPlanShape = {
      plans: [...s.plans.values()],
      reports: [...s.reports.values()],
    };
    writeFileSync(join(process.cwd(), PERSIST_FILE), JSON.stringify(shape), "utf8");
  } catch {
    // Persistence is a convenience; never let it break a request.
  }
}

function store(): DevPlanStore {
  if (!globalForDevPlans.__planchieDevPlanStore) {
    const persisted = loadPersistedPlans();
    const plans = new Map<string, DevPlan>();
    for (const p of persisted.plans ?? []) {
      // Older persisted rows predate the version field; normalize to 1.
      plans.set(p.id, { ...p, version: typeof p.version === "number" ? p.version : 1 });
    }
    const reports = new Map<string, DevReport>();
    for (const r of persisted.reports ?? []) reports.set(r.id, r);
    globalForDevPlans.__planchieDevPlanStore = { plans, reports };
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
    | "reviewNote"
    | "timezone"
    | "startsAt"
    | "endsAt"
    | "location"
    | "meetingLink"
    | "meetingLinkRevealAt"
    | "ageMin"
    | "ageMax"
    | "requiresGuardian"
    | "physicalLevel"
    | "sourceArticleId"
    | "timing"
    | "scope"
    | "artChoice"
    | "amount"
    | "currency"
    | "draftStep"
    | "source"
    | "sourceKey"
    | "demo"
    | "adminEditedAt"
    | "version"
  > &
    Partial<
      Pick<
        DevPlan,
        | "timezone"
        | "startsAt"
        | "endsAt"
        | "location"
        | "meetingLink"
        | "meetingLinkRevealAt"
        | "ageMin"
        | "ageMax"
        | "requiresGuardian"
        | "physicalLevel"
        | "sourceArticleId"
        | "timing"
        | "scope"
        | "artChoice"
        | "amount"
        | "currency"
        | "draftStep"
        | "source"
        | "sourceKey"
        | "demo"
        | "adminEditedAt"
      >
    >,
): DevPlan {
  const plan: DevPlan = {
    ...input,
    timing: input.timing ?? "schedule",
    scope: input.scope ?? "group",
    timezone: "Asia/Tehran",
    startsAt: input.startsAt ?? null,
    endsAt: input.endsAt ?? null,
    location: input.location ?? null,
    meetingLink: input.meetingLink ?? null,
    meetingLinkRevealAt: input.meetingLinkRevealAt ?? null,
    ageMin: input.ageMin ?? null,
    ageMax: input.ageMax ?? null,
    requiresGuardian: input.requiresGuardian ?? false,
    physicalLevel: input.physicalLevel ?? null,
    sourceArticleId: input.sourceArticleId ?? null,
    artChoice: input.artChoice ?? null,
    amount: input.amount ?? null,
    currency: input.currency ?? "IRR",
    draftStep: input.draftStep ?? null,
    source: input.source ?? null,
    sourceKey: input.sourceKey ?? null,
    demo: input.demo ?? false,
    adminEditedAt: input.adminEditedAt ?? null,
    version: 1,
    id: devId("devplan"),
    seatsTaken: 0,
    publishedAt: null,
    reviewNote: null,
    createdAt: Date.now(),
    deletedAt: null,
  };
  store().plans.set(plan.id, plan);
  persist();
  return plan;
}

/**
 * Admin-only read of every non-deleted plan (dev/no-DB mode). Crosses the
 * per-host boundary, so it must only be called from a role-gated admin
 * readmodel — never from a member-facing path.
 */
export function devListAllPlans(): DevPlan[] {
  return [...store().plans.values()]
    .filter((p) => p.deletedAt === null)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** All non-deleted plans hosted by a user, newest first. */
export function devListPlansByHost(hostId: string): DevPlan[] {
  return [...store().plans.values()]
    .filter((p) => p.hostId === hostId && p.deletedAt === null)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Discovery seam (TD): published, public, non-deleted plans — the only set
 * that may ever surface on the discovery read path (privacy by default).
 */
export function devListPublishedPublic(): DevPlan[] {
  return [...store().plans.values()]
    .filter(
      (p) =>
        p.deletedAt === null &&
        p.visibility === "public" &&
        p.status === "published" &&
        p.publishedAt !== null,
    )
    .sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? "") || b.createdAt - a.createdAt);
}

export function devGetPlan(id: string): DevPlan | null {
  const p = store().plans.get(id);
  if (!p || p.deletedAt !== null) return null;
  return p;
}

/** Look up an imported fixture by its stable key (idempotent re-import). */
export function devGetPlanBySourceKey(sourceKey: string): DevPlan | null {
  for (const p of store().plans.values()) {
    if (p.sourceKey === sourceKey) return p;
  }
  return null;
}

/**
 * Soft-delete a plan (admin trash). The row stays in the store with
 * `deletedAt` set so it can be restored; every read path already filters
 * `deletedAt === null`, so it disappears from lists, discovery and the wheel.
 */
export function devSoftDeletePlan(id: string): DevPlan | null {
  const p = store().plans.get(id);
  if (!p || p.deletedAt !== null) return null;
  p.deletedAt = Date.now();
  p.version += 1;
  persist();
  return p;
}

/** Restore a soft-deleted plan. Publication state is NOT restored automatically. */
export function devRestorePlan(id: string): DevPlan | null {
  const p = store().plans.get(id);
  if (!p || p.deletedAt === null) return null;
  p.deletedAt = null;
  p.version += 1;
  persist();
  return p;
}

/** Trash listing — soft-deleted plans, newest deletion first. */
export function devListDeletedPlans(): DevPlan[] {
  return [...store().plans.values()]
    .filter((p) => p.deletedAt !== null)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
}

/** Mark a plan as admin-edited so a re-import never overwrites the change. */
export function devMarkPlanAdminEdited(id: string): DevPlan | null {
  const p = store().plans.get(id);
  if (!p || p.deletedAt !== null) return null;
  p.adminEditedAt = Date.now();
  p.version += 1;
  persist();
  return p;
}

/**
 * Editorial review queue (#30): non-deleted plans awaiting review, newest
 * first. Curator category scoping is applied by the use-case, not here.
 */
export function devListPlansByStatus(status: string): DevPlan[] {
  return [...store().plans.values()]
    .filter((p) => p.deletedAt === null && p.status === status)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function devUpdatePlan(id: string, patch: Partial<DevPlan>): DevPlan | null {
  const p = store().plans.get(id);
  if (!p || p.deletedAt !== null) return null;
  Object.assign(p, patch);
  p.version += 1;
  persist();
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
  p.version += 1;
  persist();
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
  persist();
  return report;
}

export function devListReportsByPlan(planId: string): DevReport[] {
  return [...store().reports.values()]
    .filter((r) => r.planId === planId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** Test helper: permanently remove one plan row (fixture reset only). */
export function devRemovePlan(id: string): boolean {
  const removed = store().plans.delete(id);
  if (removed) persist();
  return removed;
}

/** Test helper: wipe the in-memory plan store between cases. */
export function devResetPlanStore(): void {
  const s = store();
  s.plans.clear();
  s.reports.clear();
  persist();
}
