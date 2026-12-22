import { NextResponse } from "next/server";
import { listUserSessions } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * GET /api/sessions — the caller's own sessions (ST04).
 *
 * Owner-scoped: the user id comes from the session, never the request. Returns
 * metadata only (never the token or its hash) so the owner can recognise a
 * device and revoke a suspicious session.
 *
 * Responses are `private, no-store` — session metadata is private to the owner.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن نشست‌ها باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  const sessions = await listUserSessions(user.userId, user.sessionId);
  return NextResponse.json({ sessions }, { headers: NO_STORE });
}
