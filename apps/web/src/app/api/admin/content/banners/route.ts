import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import { saveBanner } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { buildContentActor } from "@/lib/content/server";
import { logger } from "@/lib/logger";

/**
 * POST /api/admin/content/banners — create or update a banner (بنر).
 * Admin-only (`content.manage`). Body is the banner input; `id` present = update.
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
    const banner = saveBanner(body, buildContentActor(user));
    return NextResponse.json({ ok: true, banner });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "banner save failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
