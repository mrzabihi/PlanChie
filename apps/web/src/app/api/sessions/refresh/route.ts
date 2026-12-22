import { NextResponse } from "next/server";
import { refreshSession } from "@planchie/core";
import { readSessionToken, setSessionCookie } from "@/lib/auth/cookies";

/**
 * POST /api/sessions/refresh — ST04 session token rotation.
 *
 * The caller presents the current session cookie; if it is still live (not
 * revoked, not expired, not idle) a NEW token is issued and the stored hash is
 * replaced in place. The old token stops working immediately, so a revoked
 * session is rejected here exactly as on the request path (401).
 *
 * Responses are `private, no-store` — a session token must never be cached.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST() {
  const token = await readSessionToken();
  if (!token) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای تازه‌سازی نشست باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  const refreshed = await refreshSession(token);
  if (!refreshed) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "نشست معتبر نیست" },
      { status: 401, headers: NO_STORE },
    );
  }
  await setSessionCookie(refreshed.token);
  return NextResponse.json(
    { ok: true, expiresAt: refreshed.expiresAt.toISOString() },
    { headers: NO_STORE },
  );
}
