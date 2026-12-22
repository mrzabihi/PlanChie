import { NextResponse } from "next/server";
import { confirmDualRoleParticipation, rateLimitAllow } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

const NO_STORE = { "Cache-Control": "private, no-store" };
const LIMIT = 20;
const WINDOW_MS = 60 * 1000;

/**
 * PS04 — confirm dual-role participation (host + participant) on a plan.
 *
 * The caller is always the session user; the plan id comes from the path and
 * is validated server-side (host ownership + server-clock end time). A repeat
 * or concurrent request returns the same stamp and never bumps the counter or
 * creates a financial effect twice.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ثبت نقش دوگانه باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  if (!rateLimitAllow(`plans:dual-role:${user.userId}`, LIMIT, WINDOW_MS)) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message_fa: "کمی صبر کن و دوباره تلاش کن" },
      { status: 429, headers: NO_STORE },
    );
  }

  const { id } = await params;
  try {
    const result = await confirmDualRoleParticipation({
      userId: user.userId,
      planId: id,
    });
    return NextResponse.json(result, { status: result.created ? 201 : 200, headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err, planId: id, userId: user.userId }, "dual-role participation failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام ثبت نقش دوگانه" },
      { status: 500, headers: NO_STORE },
    );
  }
}
