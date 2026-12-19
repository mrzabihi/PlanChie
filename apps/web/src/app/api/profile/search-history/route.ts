import { NextResponse } from "next/server";
import {
  clearMySearchHistory,
  listMySearchHistory,
  recordSearch,
} from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * ST07 — owner-scoped search history.
 *
 * GET    — the caller's own recorded searches, newest first.
 * POST   — record one search (no-op unless the owner opted in to personalization).
 * DELETE — hard-delete every recorded search for the caller.
 *
 * A guest gets 401; a signed-in caller only ever sees or clears their own rows.
 * Responses are `private, no-store` so history never lands in a shared cache.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن تاریخچهٔ جست‌وجو باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const history = await listMySearchHistory(user.userId);
    return NextResponse.json({ history }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "search history read failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ثبت تاریخچهٔ جست‌وجو باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "BAD_REQUEST", message_fa: "درخواست نامعتبر است" },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const result = await recordSearch(user.userId, body as Parameters<typeof recordSearch>[1]);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    if (err instanceof Error && err.name === "ZodError") {
      return NextResponse.json(
        { code: "INVALID", message_fa: "مقدار نامعتبر است" },
        { status: 400, headers: NO_STORE },
      );
    }
    logger.error({ err }, "search history record failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای پاک کردن تاریخچهٔ جست‌وجو باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const result = await clearMySearchHistory(user.userId);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "search history clear failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}
