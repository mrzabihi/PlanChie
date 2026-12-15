import { NextResponse } from "next/server";
import { syncPassportStamps } from "@planchie/core/passport";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET /api/passport/stamps — the owner's vintage passport book.
 *
 * Owner-scoped: reads only the signed-in user's issued stamps. Runs a sync
 * first so any newly-earned stamp is issued idempotently (a retried request
 * never duplicates a stamp or a page). Returns the pages + the durable stamp
 * rows; the client renders the SVG template with the real date/serial.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن گذرنامه باید وارد شوی" },
      { status: 401 },
    );
  }

  try {
    const { issued, book } = await syncPassportStamps(user.userId);
    return NextResponse.json(
      {
        pages: book.pages,
        stamps: book.stamps,
        newlyIssued: issued.map((s) => s.stampId),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    logger.error({ err, userId: user.userId }, "passport stamps read failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام خواندن گذرنامه" },
      { status: 500 },
    );
  }
}
