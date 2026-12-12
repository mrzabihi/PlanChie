import { NextResponse } from "next/server";
import { isDevMagazineMode, publishPlan, recordConversionEvent } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * POST /api/plans/[id]/publish — host publishes a draft (RC9-safe).
 * public → pending_review (D11 editorial gate); private → published directly.
 * Paid plans are rejected until R5.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای انتشار پلن باید وارد شوی." },
      { status: 401 },
    );
  }

  const { id } = await params;

  try {
    const result = await publishPlan(id, { userId: user.userId, role: user.role });

    // Magazine conversion hook: publishing a plan that originated from an
    // article counts as that article's plan_published event (dedup-safe).
    // Dev-mode only for the slice; best-effort, never fails the publish.
    const sourceArticleId = result.sourceArticleId;
    if (isDevMagazineMode() && sourceArticleId) {
      try {
        await recordConversionEvent(
          { articleId: sourceArticleId, event: "plan_published", planId: id },
          user.userId,
        );
      } catch (err) {
        logger.warn({ err, sourceArticleId, planId: id }, "magazine plan_published hook failed");
      }
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "publish plan failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
