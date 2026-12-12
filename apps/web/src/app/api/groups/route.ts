import { NextResponse } from "next/server";
import { createGroup, listMyGroups } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * Groups API (Channel = group, CIMO phase 1).
 *
 * GET  /api/groups  → groups the current user owns
 * POST /api/groups  → create a group (handle + name + visibility + join + emblem)
 *
 * Social connection is opt-in and mutual-consent (non-negotiable #11); a group
 * is private by default unless the creator chooses public.
 */

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن گروه‌هایت باید وارد شوی." },
      { status: 401 },
    );
  }
  const groups = await listMyGroups({ userId: user.userId });
  return NextResponse.json({ groups });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ساخت گروه باید وارد شوی." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "بدنهٔ درخواست نامعتبر است." },
      { status: 422 },
    );
  }

  try {
    const result = await createGroup(body as never, { userId: user.userId });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, userId: user.userId }, "create group failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام ساخت گروه" },
      { status: 500 },
    );
  }
}
