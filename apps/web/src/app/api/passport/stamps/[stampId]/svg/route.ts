import { NextResponse } from "next/server";
import { getPassportBook } from "@planchie/core/passport";
import { getCurrentUser } from "@/lib/auth/current-user";
import { renderStampSvg } from "@/lib/passport/render-stamp";
import { logger } from "@/lib/logger";

/**
 * GET /api/passport/stamps/:stampId/svg — the owner's rendered stamp.
 *
 * Renders the stamp's SVG template with the REAL per-issuance data (Jalali
 * date, serial, city) for the signed-in owner. The date and serial come from
 * the durable issuance row — never from the client. Owner-scoped: a stamp the
 * user has not earned returns 404 (no leakage of another user's serial).
 *
 * The SVG is served with a strict content type and no-store; all interpolated
 * values are XML-escaped inside `renderStampSvg`.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ stampId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن مُهر باید وارد شوی" },
      { status: 401 },
    );
  }

  const { stampId } = await params;
  const book = getPassportBook(user.userId);
  const issued = book.stamps.find((s) => s.stampId === stampId);
  if (!issued) {
    return NextResponse.json(
      { code: "NOT_FOUND", message_fa: "این مُهر هنوز در گذرنامهٔ تو نیست" },
      { status: 404 },
    );
  }

  try {
    const svg = await renderStampSvg(stampId, {
      issuedAt: issued.issuedAt,
      serial: issued.serial,
      city: issued.city,
    });
    if (!svg) {
      return NextResponse.json(
        { code: "NOT_FOUND", message_fa: "قالب این مُهر یافت نشد" },
        { status: 404 },
      );
    }
    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      },
    });
  } catch (err) {
    logger.error({ err, userId: user.userId, stampId }, "stamp render failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام ساخت مُهر" },
      { status: 500 },
    );
  }
}
