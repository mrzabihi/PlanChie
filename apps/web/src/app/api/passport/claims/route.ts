import { NextResponse } from "next/server";
import { z } from "zod";
import {
  decideExperienceClaim,
  getClaimStats,
  listClaims,
  rateLimitAllow,
  revokeExperienceClaim,
} from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * PS05 — the member's answer to «این تجربه رو انجام دادی؟» and its correction.
 *
 * GET    /api/passport/claims — owner-scoped claims + recomputed stats.
 * POST   /api/passport/claims — decide (earned | skipped | deferred) for a plan.
 * DELETE /api/passport/claims — revoke («پس گرفتن مهر») for a plan.
 *
 * Owner-scoped: the user id always comes from the session, never the body.
 * The plan's end time is read from the server's own plan record. The claim +
 * stamp write is one transaction; the partial unique index and the stamp PK
 * make a double tap / two devices return the same stamp. Self-declaration
 * creates no reward, financial proof, or settlement.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

const CLAIM_LIMIT = 30;
const CLAIM_WINDOW_MS = 60 * 1000;

const decideSchema = z.object({
  planId: z.string().min(1).max(200),
  occurrenceId: z.string().min(1).max(200).optional(),
  decision: z.enum(["earned", "skipped", "deferred"]),
});

const revokeSchema = z.object({
  planId: z.string().min(1).max(200),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن پاسخ‌ها باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  try {
    const [claims, stats] = await Promise.all([listClaims(user.userId), getClaimStats(user.userId)]);
    return NextResponse.json({ claims, stats }, { headers: NO_STORE });
  } catch (err) {
    logger.error({ err, userId: user.userId }, "passport claims read failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام خواندن پاسخ‌ها" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ثبت پاسخ باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  if (!rateLimitAllow(`passport:claim:${user.userId}`, CLAIM_LIMIT, CLAIM_WINDOW_MS)) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message_fa: "کمی صبر کن و دوباره تلاش کن" },
      { status: 429, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "BAD_REQUEST", message_fa: "درخواست نامعتبر است" },
      { status: 400, headers: NO_STORE },
    );
  }

  const parsed = decideSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "اطلاعات درخواست معتبر نیست" },
      { status: 422, headers: NO_STORE },
    );
  }

  try {
    const result = await decideExperienceClaim({
      userId: user.userId,
      planId: parsed.data.planId,
      occurrenceId: parsed.data.occurrenceId ?? null,
      decision: parsed.data.decision,
    });
    return NextResponse.json(
      {
        claim: result.claim,
        stamp: result.stamp,
        decision: result.decision,
        reason_fa: result.reason_fa,
        created: result.created,
        stats: result.stats,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err, userId: user.userId }, "passport claim decision failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام ثبت پاسخ" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای پس گرفتن مُهر باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  if (!rateLimitAllow(`passport:claim:${user.userId}`, CLAIM_LIMIT, CLAIM_WINDOW_MS)) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message_fa: "کمی صبر کن و دوباره تلاش کن" },
      { status: 429, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "BAD_REQUEST", message_fa: "درخواست نامعتبر است" },
      { status: 400, headers: NO_STORE },
    );
  }

  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "اطلاعات درخواست معتبر نیست" },
      { status: 422, headers: NO_STORE },
    );
  }

  try {
    const result = await revokeExperienceClaim({
      userId: user.userId,
      planId: parsed.data.planId,
    });
    return NextResponse.json(
      {
        claim: result.claim,
        stamp: result.stamp,
        reason_fa: result.reason_fa,
        stats: result.stats,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err, userId: user.userId }, "passport claim revoke failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام پس گرفتن مُهر" },
      { status: 500, headers: NO_STORE },
    );
  }
}
