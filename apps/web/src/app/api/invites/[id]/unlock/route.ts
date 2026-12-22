import { NextResponse } from "next/server";
import { unlockInvite } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { setInviteGrantCookie } from "@/lib/invite/cookies";
import { appErrorResponse } from "@/lib/http/error-response";
import { logger } from "@/lib/logger";

/** Server-derived client identity for the unlock rate limit (SE05). */
function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0];
    if (first) return first.trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

/**
 * POST /api/invites/[id]/unlock — verify password (or open) → issue grant.
 *
 * Rate-limited per invite + origin in the usecase. On success the scoped
 * AccessGrant token is delivered only as an HttpOnly cookie (path=/invite/[id])
 * and the authorized details are returned with `no-store`. The raw password is
 * read from the body only to verify; it is never returned, stored, or logged.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      // empty/absent body is fine for open invites
    }

    const password = typeof body.password === "string" ? body.password : undefined;
    const origin = req.headers.get("origin") ?? undefined;
    const clientKey = clientIp(req);

    const result = await unlockInvite(id, password, { origin, clientKey });
    await setInviteGrantCookie(id, result.grantToken);

    return NextResponse.json(
      { ok: true, invite: result.invite, grantExpiresAt: result.grantExpiresAt },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof AppError) {
      return appErrorResponse(err);
    }
    logger.error({ err, inviteId: id }, "unlock invite failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500 },
    );
  }
}
