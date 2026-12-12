import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import { getConversionReport, seedMagazineDemo } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET /api/magazine/articles/[id]/report — admin/editor conversion report:
 * unique readers vs plan creators with an honest 7-day window note.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  seedMagazineDemo();

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }
  if (user.role !== "admin" && user.role !== "curator") {
    return NextResponse.json(
      { code: "FORBIDDEN", message_fa: "اجازهٔ این کار را نداری." },
      { status: 403 },
    );
  }

  const { id } = await params;
  try {
    return NextResponse.json({ ok: true, ...(await getConversionReport(id)) });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, articleId: id }, "conversion report failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}