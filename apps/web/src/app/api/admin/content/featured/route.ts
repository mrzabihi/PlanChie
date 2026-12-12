import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import { removeFeatured, setFeatured } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { buildContentActor } from "@/lib/content/server";
import { logger } from "@/lib/logger";

/**
 * POST /api/admin/content/featured — pin a plan as featured (upsert by planId).
 * DELETE /api/admin/content/featured — un-pin (body { id }).
 * Admin-only (`content.manage`).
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
    const featured = setFeatured(body, buildContentActor(user));
    return NextResponse.json({ ok: true, featured });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "featured save failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const result = removeFeatured(body, buildContentActor(user));
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "featured remove failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
