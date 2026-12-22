import { NextResponse } from "next/server";
import { markNotificationRead } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * PATCH /api/notifications/[id] — mark ONE notification read.
 *
 * Owner-scoped: a foreign id returns 404 (no existence leak), never 403.
 * Responses are `private, no-store` — notifications are private to the owner.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function PATCH(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  const { id } = await ctx.params;
  const updated = await markNotificationRead(id, user.userId);
  if (!updated) {
    return NextResponse.json(
      { code: "NOT_FOUND", message_fa: "اعلان پیدا نشد" },
      { status: 404, headers: NO_STORE },
    );
  }
  return NextResponse.json({ notification: updated }, { headers: NO_STORE });
}
