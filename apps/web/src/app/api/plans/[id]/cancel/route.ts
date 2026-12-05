import { NextResponse } from "next/server";
import { cancelPlan } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * POST /api/plans/[id]/cancel — host or admin cancels a published plan.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای لغو پلن باید وارد شوی." },
      { status: 401 },
    );
  }

  const { id } = await params;

  try {
    const result = await cancelPlan(id, { userId: user.userId, role: user.role });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "cancel plan failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
