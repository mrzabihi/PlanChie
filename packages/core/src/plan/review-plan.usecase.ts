import { and, eq, isNull, sql } from "drizzle-orm";
import { db, plan as planTable } from "@planchie/db";
import { Errors } from "@planchie/shared";
import {
  devGetPlan,
  devListPlansByStatus,
  devTransitionPlanStatus,
  isDevPlanMode,
} from "./dev-store";

/**
 * Editorial review (D11 + #30). A curator (or admin) moves a pending_review
 * plan forward. Only these three actions happen here — the host (or admin)
 * does the final publish from `approved` via publishPlan, and archiving a live
 * plan is archivePlan. AI never calls this (non-negotiable #10).
 *
 * SE01: a scoped curator (reviewWorlds set) may only act on plans whose `world`
 * is in their scope; an admin bypasses scoping.
 */

export type ReviewAction = "approve" | "request_revision" | "reject";

export interface ReviewPlanContext {
  userId: string;
  role?: string;
  /** SE01: curator category scoping; NULL = reviews everything. */
  reviewWorlds?: string[] | null;
}

export type ReviewOutcome = "approved" | "needs_revision" | "rejected";

export interface ReviewResult {
  id: string;
  status: ReviewOutcome;
}

const TRANSITIONS: Record<ReviewAction, { to: ReviewOutcome; noteRequired: boolean }> = {
  approve: { to: "approved", noteRequired: false },
  request_revision: { to: "needs_revision", noteRequired: true },
  reject: { to: "rejected", noteRequired: false },
};

function assertReviewer(ctx: ReviewPlanContext): void {
  if (ctx.role !== "curator" && ctx.role !== "admin") {
    throw Errors.forbidden("فقط سردبیر یا مدیر می‌تواند پلن را بررسی کند.");
  }
}

function inScope(ctx: ReviewPlanContext, world: string | null): boolean {
  if (ctx.role === "admin") return true;
  // Fail closed: a curator with no explicit world scope reviews NOTHING. A null
  // or empty `reviewWorlds` must never be read as "all worlds" — that would let
  // an unscoped curator act on any category. Scope is granted explicitly.
  if (!ctx.reviewWorlds || ctx.reviewWorlds.length === 0) return false;
  return world !== null && ctx.reviewWorlds.includes(world);
}

export async function reviewPlan(
  id: string,
  action: ReviewAction,
  note: string | undefined,
  ctx: ReviewPlanContext,
): Promise<ReviewResult> {
  assertReviewer(ctx);
  const transition = TRANSITIONS[action];
  if (transition.noteRequired && (typeof note !== "string" || note.trim().length === 0)) {
    throw Errors.validation({ note: "برای بازگرداندن پلن، دلیل اصلاح را بنویس." });
  }
  const trimmedNote = typeof note === "string" && note.trim().length > 0 ? note.trim() : null;

  if (isDevPlanMode()) {
    const p = devGetPlan(id);
    if (!p) throw Errors.notFound("پلن");
    if (!inScope(ctx, p.world)) throw Errors.forbidden("این پلن خارج از حوزهٔ بررسی شماست.");
    const updated = devTransitionPlanStatus(id, ["pending_review"], transition.to, {
      reviewNote: trimmedNote,
    });
    if (!updated) throw Errors.conflict("این پلن دیگر در انتظار بررسی نیست.");
    return { id, status: transition.to };
  }

  const [current] = await db
    .select({ world: planTable.world })
    .from(planTable)
    .where(and(eq(planTable.id, id), isNull(planTable.deletedAt)))
    .limit(1);
  if (!current) throw Errors.notFound("پلن");
  if (!inScope(ctx, current.world)) throw Errors.forbidden("این پلن خارج از حوزهٔ بررسی شماست.");

  // RC9: atomic conditional UPDATE from pending_review — the loser of a race
  // sees "no longer pending review" rather than a double transition.
  const updatedRows = await db
    .update(planTable)
    .set({ status: transition.to, reviewNote: trimmedNote, updatedAt: sql`now()` })
    .where(
      and(
        eq(planTable.id, id),
        eq(planTable.status, "pending_review"),
        isNull(planTable.deletedAt),
      ),
    )
    .returning({ id: planTable.id });

  if (updatedRows.length === 0) {
    throw Errors.conflict("این پلن دیگر در انتظار بررسی نیست.");
  }
  return { id, status: transition.to };
}

export interface ReviewQueueItem {
  id: string;
  title: string;
  description: string | null;
  world: string | null;
  status: string;
  hostId: string;
  updatedAt: number;
  reviewNote: string | null;
}

/** Editorial review queue (#30): pending_review plans, scoped to the reviewer. */
export async function listPlanReviewQueue(ctx: ReviewPlanContext): Promise<ReviewQueueItem[]> {
  assertReviewer(ctx);

  if (isDevPlanMode()) {
    return devListPlansByStatus("pending_review")
      .filter((p) => inScope(ctx, p.world))
      .map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        world: p.world,
        status: p.status,
        hostId: p.hostId,
        updatedAt: p.createdAt,
        reviewNote: p.reviewNote,
      }));
  }

  const rows = await db
    .select({
      id: planTable.id,
      title: planTable.title,
      description: planTable.description,
      world: planTable.world,
      status: planTable.status,
      hostId: planTable.hostId,
      updatedAt: planTable.updatedAt,
      reviewNote: planTable.reviewNote,
    })
    .from(planTable)
    .where(and(eq(planTable.status, "pending_review"), isNull(planTable.deletedAt)));

  return rows
    .filter((r) => inScope(ctx, r.world))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      world: r.world,
      status: r.status,
      hostId: r.hostId,
      updatedAt: r.updatedAt.getTime(),
      reviewNote: r.reviewNote,
    }));
}
