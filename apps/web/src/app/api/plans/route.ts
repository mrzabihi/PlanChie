import { NextResponse } from "next/server";
import { createDraftPlan, isDevMagazineMode, listMyPlans, recordConversionEvent } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET /api/plans — the current user's plans (host view), newest first.
 * Includes drafts so the wizard can offer "ادامهٔ پیش‌نویس" (draft resume).
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن پلن‌ها باید وارد شوی." },
      { status: 401 },
    );
  }

  try {
    const plans = await listMyPlans(user.userId);
    return NextResponse.json({ ok: true, plans });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "list plans failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ساخت پلن باید وارد شوی." },
      { status: 401 },
    );
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const result = await createDraftPlan(body, { userId: user.userId });

    // Magazine conversion hook: a draft that originated from an article
    // counts toward that article's draft_created event (dedup-safe).
    // Dev-mode only for the slice; the recorder is best-effort relative
    // to plan creation and must never fail it.
    const sourceArticleId = body.sourceArticleId;
    if (isDevMagazineMode() && typeof sourceArticleId === "string" && sourceArticleId) {
      try {
        await recordConversionEvent(
          { articleId: sourceArticleId, event: "draft_created" },
          user.userId,
        );
      } catch (err) {
        logger.warn({ err, sourceArticleId }, "magazine draft_created hook failed");
      }
    }

    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "create plan failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
