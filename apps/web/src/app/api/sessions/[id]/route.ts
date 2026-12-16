import { NextResponse } from "next/server";
import { revokeUserSessionById } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * DELETE /api/sessions/[id] — revoke one of the caller's own sessions (ST04).
 *
 * Owner-scoped: a foreign or unknown id returns 404 (never 403) so session ids
 * cannot be probed. The current session cannot be revoked here — logout is the
 * explicit path for that (409).
 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 });
  }
  if (id === user.sessionId) {
    return NextResponse.json(
      { code: "CONFLICT", message_fa: "برای بستن نشست فعلی از خروج استفاده کن" },
      { status: 409 },
    );
  }
  const revoked = await revokeUserSessionById(user.userId, id, user.sessionId);
  if (!revoked) {
    return NextResponse.json({ code: "NOT_FOUND" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
