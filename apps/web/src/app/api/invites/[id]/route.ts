import { NextResponse } from "next/server";
import { getAuthorizedInvite } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { readInviteGrantCookie } from "@/lib/invite/cookies";
import { logger } from "@/lib/logger";

/**
 * GET /api/invites/[id] — authorized read, re-checks the grant every request.
 *
 * Returns private details only when a valid, un-revoked, un-expired grant for
 * THIS invite is present (scoped HttpOnly cookie). Without it, returns 403 —
 * the direct-API test asserts private data never leaks here. `no-store`.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    const grantToken = await readInviteGrantCookie(id);
    const invite = await getAuthorizedInvite(id, grantToken);
    if (!invite) {
      return NextResponse.json(
        { code: "INVITATION_INVALID", message_fa: "برای دیدن این دعوت ابتدا رمز را وارد کن." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json({ ok: true, invite }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, inviteId: id }, "get authorized invite failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500 },
    );
  }
}
