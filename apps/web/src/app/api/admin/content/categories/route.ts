import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import { saveCategory } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { buildContentActor } from "@/lib/content/server";
import { logger } from "@/lib/logger";

/**
 * POST /api/admin/content/categories — create or update a category (دسته).
 * Admin-only (`content.manage`). Body is the category input; `id` present = update.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const category = saveCategory(body, buildContentActor(user));
    return NextResponse.json({ ok: true, category });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "category save failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
