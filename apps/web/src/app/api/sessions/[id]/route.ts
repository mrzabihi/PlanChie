import { NextResponse } from "next/server";
import { revokeUserSessionById } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * DELETE /api/sessions/[id] — revoke one of the caller's own sessions (ST04).
 *
 * Owner-scoped: a foreign or unknown id returns 404 (never 403) so session ids
 * cannot be probed. The current session cannot be revoked here — logout is the
 * explicit path for that (409).
 *
 * Responses are `private, no-store` — session metadata is private to the owner.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای مدیریت نشست‌ها باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { code: "NOT_FOUND", message_fa: "نشست پیدا نشد" },
      { status: 404, headers: NO_STORE },
    );
  }
  if (id === user.sessionId) {
    return NextResponse.json(
      { code: "CONFLICT", message_fa: "برای بستن نشست فعلی از خروج استفاده کن" },
      { status: 409, headers: NO_STORE },
    );
  }
  const revoked = await revokeUserSessionById(user.userId, id, user.sessionId);
  if (!revoked) {
    return NextResponse.json(
      { code: "NOT_FOUND", message_fa: "نشست پیدا نشد" },
      { status: 404, headers: NO_STORE },
    );
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
