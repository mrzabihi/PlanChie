import { NextResponse } from "next/server";
import { getInviteShell } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { logger } from "@/lib/logger";

/**
 * GET /api/invites/[id]/shell — public shell, no grant required.
 *
 * Deliberately returns ONLY lock-state flags + a safe teaser. It must never
 * include the plan title, cover, time, location, or any private field — the
 * direct-API test asserts this. `no-store` because the shell can change
 * (expire / cancel) and must never be cached with a stale lock state.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const shell = await getInviteShell(id);
    if (!shell) {
      return NextResponse.json(
        { code: "NOT_FOUND", message_fa: "دعوت پیدا نشد." },
        { status: 404 },
      );
    }
    return NextResponse.json(shell, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, inviteId: id }, "get invite shell failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500 },
    );
  }
}
