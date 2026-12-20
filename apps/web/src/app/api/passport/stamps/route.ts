import { NextResponse } from "next/server";
import { z } from "zod";
import { decideStampForPlan, rateLimitAllow, syncPassportStamps } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET  /api/passport/stamps — the owner's vintage passport book.
 * POST /api/passport/stamps — PS03: decide a stamp for a real plan.
 *
 * Owner-scoped: reads only the signed-in user's issued stamps. Runs a sync
 * first so any newly-earned stamp is issued idempotently (a retried request
 * never duplicates a stamp or a page). Returns the pages + the durable stamp
 * rows; the client renders the SVG template with the real date/serial.
 *
 * PS03: the POST decision is server-authoritative. The plan's end time is read
 * from the server's own plan record (never from the request body), so a client
 * cannot claim an experience has ended. Before the end time an «earned»
 * decision is rejected with a reason and no row is written; after the end time
 * only an explicit «earned» writes a stamp. The (user_id, plan_id) primary key
 * makes a concurrent double tap insert exactly one row.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

const DECIDE_LIMIT = 30;
const DECIDE_WINDOW_MS = 60 * 1000;

const decideSchema = z.object({
  planId: z.string().min(1).max(200),
  decision: z.enum(["earned", "skipped", "deferred"]),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن گذرنامه باید وارد شوی" },
      { status: 401 },
    );
  }

  try {
    const { issued, book } = await syncPassportStamps(user.userId);
    return NextResponse.json(
      {
        pages: book.pages,
        stamps: book.stamps,
        newlyIssued: issued.map((s) => s.stampId),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    logger.error({ err, userId: user.userId }, "passport stamps read failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام خواندن گذرنامه" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ثبت مُهر باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  if (!rateLimitAllow(`passport:decide:${user.userId}`, DECIDE_LIMIT, DECIDE_WINDOW_MS)) {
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
    const result = await decideStampForPlan(user.userId, parsed.data.planId, parsed.data.decision);
    return NextResponse.json(
      {
        stamp: result.stamp,
        decision: result.decision,
        reason_fa: result.reason_fa,
        created: result.created,
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err, userId: user.userId }, "passport stamp decision failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام ثبت مُهر" },
      { status: 500, headers: NO_STORE },
    );
  }
}
