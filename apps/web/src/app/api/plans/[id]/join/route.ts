import { NextResponse } from "next/server";
import { devRecordConfirmedDiscoverySuccess, joinPlan, rateLimitAllow } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

const NO_STORE = { "Cache-Control": "private, no-store" };
const LIMIT = 20;
const WINDOW_MS = 60 * 1000;

/**
 * D07 — join a plan (or send a membership request) from discovery.
 *
 * The caller is always the session user. The server decides admission from
 * the plan's join_policy and capacity (never from the request body), bumps
 * the seat counter atomically, and is idempotent on a repeat request. A paid
 * plan is never finalized here — payment is a separate verified flow.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای پیوستن به پلن باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  if (!rateLimitAllow(`plans:join:${user.userId}`, LIMIT, WINDOW_MS)) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message_fa: "کمی صبر کن و دوباره تلاش کن" },
      { status: 429, headers: NO_STORE },
    );
  }

  const { id } = await params;
  try {
    const result = await joinPlan({ userId: user.userId, planId: id });
    // D07 — `join_requested` is a success event: recorded only when the server
    // actually joined or created a request, never for an idempotent repeat
    // (`already`). The dedup key is hashed before storage.
    devRecordConfirmedDiscoverySuccess(
      "join_requested",
      result.outcome !== "already",
      { origin: "/discover", kind: "plan" },
      `join_requested:${id}:${user.userId}`,
    );
    return NextResponse.json(result, {
      status: result.outcome === "joined" ? 201 : 200,
      headers: NO_STORE,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err, planId: id, userId: user.userId }, "join plan failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام پیوستن به پلن" },
      { status: 500, headers: NO_STORE },
    );
  }
}
