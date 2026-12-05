import { NextResponse } from "next/server";
import { createReport } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * POST /api/reports — SAFE-001: an authenticated user reports a plan.
 * Guest reporting (fingerprint + rate-limit) arrives with R6 moderation —
 * never faked here.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای گزارش دادن باید وارد شوی." },
      { status: 401 },
    );
  }

  try {
    const body = await req.json();
    const result = await createReport(body, { userId: user.userId });
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "create report failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
