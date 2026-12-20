import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import { deleteMemoryMedia, getMemoryMediaForViewer } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { buildMagazineActor } from "@/lib/magazine/server";
import { logger } from "@/lib/logger";

/**
 * GET    /api/magazine/memories/[id]/media/[mediaId] — serve photo bytes.
 * DELETE /api/magazine/memories/[id]/media/[mediaId] — owner removes a photo.
 *
 * The GET is the single live gate: on EVERY request it re-reads the memory and
 * serves the bytes only while the memory is `published` AND this photo is in
 * the consented `publicMedia` snapshot — or the caller is the owner. A revoked
 * memory therefore closes the original, the thumbnail (`?variant=thumb`), and
 * any previously shared link in the same instant. No static path, no cache.
 */

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; mediaId: string }> },
) {
  const { id, mediaId } = await params;
  const variant = new URL(request.url).searchParams.get("variant") === "thumb" ? "thumb" : "original";

  const user = await getCurrentUser();
  const media = await getMemoryMediaForViewer(id, mediaId, user?.userId ?? null, variant);
  if (!media) {
    return new NextResponse(null, { status: 404 });
  }

  return new NextResponse(new Uint8Array(media.data), {
    status: 200,
    headers: {
      "Content-Type": media.mime,
      "Content-Length": String(media.data.length),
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
    await deleteMemoryMedia({ memoryId: id, mediaId }, buildMagazineActor(user));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, memoryId: id, mediaId }, "memory media delete failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
