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
    id: devId("devplan"),
    seatsTaken: 0,
    publishedAt: null,
    reviewNote: null,
    createdAt: Date.now(),
    deletedAt: null,
  };
  store().plans.set(plan.id, plan);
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

/** Test helper: wipe the in-memory plan store between cases. */
export function devResetPlanStore(): void {
  const s = store();
  s.plans.clear();
  s.reports.clear();
}
