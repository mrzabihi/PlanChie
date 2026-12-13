import { NextResponse } from "next/server";
import { getPlan, isRevealedNow, updateDraftPlan } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET /api/plans/[id] — a single plan. Privacy (non-negotiable #7): a private
 * plan is returned only to its host; otherwise only a published public plan is
 * reachable. Deleted plans resolve to 404.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن پلن باید وارد شوی." },
      { status: 401 },
    );
  }

  const { id } = await params;

  try {
    const plan = await getPlan(id);
    const isHost = plan?.hostId === user.userId;
    const isPublicPublished = plan?.visibility === "public" && plan?.status === "published";
    if (!plan || (!isHost && !isPublicPublished)) {
      return NextResponse.json({ code: "NOT_FOUND", message_fa: "پلن پیدا نشد." }, { status: 404 });
    }

    // Disclosure (owner directive 2026-12-13): the exact address and the online
    // link are time-gated. A non-host viewer receives them only once the reveal
    // instant has passed — the hidden value never appears in the JSON response.
    if (!isHost) {
      const now = new Date();
      const addressRevealed = isRevealedNow({
        revealAt: plan.location?.addressRevealAt ?? null,
        startsAt: plan.startsAt,
        now,
      });
      const linkRevealed = isRevealedNow({
        revealAt: plan.meetingLinkRevealAt,
        startsAt: plan.startsAt,
        now,
      });
      const safe = {
        ...plan,
        meetingLink: linkRevealed ? plan.meetingLink : null,
        location: plan.location
          ? { ...plan.location, addressExact: addressRevealed ? plan.location.addressExact : null }
          : null,
      };
      return NextResponse.json({ ok: true, plan: safe });
    }

    return NextResponse.json({ ok: true, plan });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "get plan failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}

/**
 * PATCH /api/plans/[id] — host updates a DRAFT plan (schedule, location,
 * capacity, axes). Non-draft plans are rejected (state machine §1).
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ویرایش پلن باید وارد شوی." },
      { status: 401 },
    );
  }

  const { id } = await params;

  try {
    const body = await req.json();
    const result = await updateDraftPlan(id, body, { userId: user.userId });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "update plan failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
