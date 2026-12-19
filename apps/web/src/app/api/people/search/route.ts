import { NextResponse } from "next/server";
import { searchPeople } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET /api/people/search?q=…&exclude=id1,id2 — search real, active accounts by
 * @handle or display name for the «با چه کسانی» people picker (gap G2).
 *
 * Auth required (this is not a public directory). The caller is always excluded
 * from their own results. Never returns phone/email — only public identity.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای جست‌وجوی افراد باید وارد شوی" },
      { status: 401 },
    );
  }

  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") ?? "";
    const excludeParam = url.searchParams.get("exclude") ?? "";
    const exclude = excludeParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    // Always exclude the caller; they cannot add themselves. ST09: the
    // viewer's block list is applied server-side inside searchPeople.
    const results = await searchPeople(q, {
      excludeUserIds: [user.userId, ...exclude],
      limit: 8,
      viewerId: user.userId,
    });
    return NextResponse.json({ ok: true, results });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "people search failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
