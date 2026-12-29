import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import { deletePlanMedia, getPlanMediaBlob, getPlan } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET    /api/plans/[id]/media/[mediaId] — serve photo bytes (live-gated).
 * DELETE /api/plans/[id]/media/[mediaId] — host removes a photo.
 *
 * The GET re-checks access on EVERY request: the host always sees their own
 * draft media; anyone else sees it only while the plan is published and public.
 * A private/draft plan's media is never served to a non-host. No static path,
 * no public cache.
 */

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; mediaId: string }> },
) {
  const { id, mediaId } = await params;
  const variant = new URL(request.url).searchParams.get("variant") === "thumb" ? "thumb" : "original";

  const user = await getCurrentUser();
  const plan = await getPlan(id);
  if (!plan) return new NextResponse(null, { status: 404 });

  const isHost = user?.userId === plan.hostId;
  const isPublicPublished = plan.status === "published" && plan.visibility === "public";
  if (!isHost && !isPublicPublished) {
    return new NextResponse(null, { status: 404 });
  }

  const blob = getPlanMediaBlob(id, mediaId, variant);
  if (!blob) return new NextResponse(null, { status: 404 });

  return new NextResponse(new Uint8Array(blob.data), {
    status: 200,
    headers: {
      "Content-Type": blob.mime,
      "Content-Length": String(blob.data.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; mediaId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای حذف عکس باید وارد شوی" },
      { status: 401 },
    );
  }
  const { id, mediaId } = await params;
  try {
    deletePlanMedia({ planId: id, mediaId }, { userId: user.userId });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id, mediaId }, "plan media delete failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
