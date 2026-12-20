import { NextResponse } from "next/server";
import { listPassportExperiences } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * PS06 — the owner's experience index (between the stamps).
 *
 * GET /api/passport/experiences?role=&year=&world=&page=&pageSize=
 *
 * Owner-scoped: the user id always comes from the session. Stable order, no
 * duplicates (a recurring event appears once), and `total` is global across
 * all pages — never the current page's length.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

function parseNumber(raw: string | null): number | null {
  if (raw === null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن تجربه‌ها باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  const url = new URL(request.url);
  const roleRaw = url.searchParams.get("role");
  const role = roleRaw === "hosted" || roleRaw === "attended" ? roleRaw : "all";
  const year = parseNumber(url.searchParams.get("year"));
  const world = url.searchParams.get("world");
  const page = parseNumber(url.searchParams.get("page")) ?? 1;
  const pageSize = parseNumber(url.searchParams.get("pageSize")) ?? undefined;

  try {
    const result = await listPassportExperiences(user.userId, {
      role,
      year,
      world,
      page,
      pageSize,
    });
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    logger.error({ err, userId: user.userId }, "passport experiences read failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام خواندن تجربه‌ها" },
      { status: 500, headers: NO_STORE },
    );
  }
}
