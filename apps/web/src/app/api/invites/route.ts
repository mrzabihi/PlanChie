import { NextResponse } from "next/server";
import { createInvite } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * POST /api/invites — host creates an invitation card for one of their plans.
 * Auth required. Returns the un-guessable invite id (the shareable URL path).
 * The raw password is accepted here only to be hashed server-side; it is never
 * echoed back or logged.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ساخت دعوت‌نامه باید وارد شوی." },
      { status: 401 },
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const result = await createInvite(body, { userId: user.userId });
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "create invite failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500 },
    );
  }
}
