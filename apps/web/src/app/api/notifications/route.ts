import { NextResponse } from "next/server";
import { countMyUnread, listMyNotifications, markAllMyNotificationsRead } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * GET   /api/notifications        — the caller's notifications + unread count.
 * PATCH /api/notifications        — mark ALL of the caller's notifications read.
 *
 * Owner-scoped: the user id comes from the session, never the request body.
 * Responses are `private, no-store` — notifications are private to the owner.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن اعلان‌ها باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  const [notifications, unread] = await Promise.all([
    listMyNotifications(user.userId),
    countMyUnread(user.userId),
  ]);
  return NextResponse.json({ notifications, unread }, { headers: NO_STORE });
}

export async function PATCH() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  const changed = await markAllMyNotificationsRead(user.userId);
  return NextResponse.json({ changed }, { headers: NO_STORE });
}
