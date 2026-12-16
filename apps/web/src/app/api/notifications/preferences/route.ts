import { NextResponse } from "next/server";
import {
  getMyNotificationPreference,
  updateMyNotificationPreference,
  type updatePreferenceInput,
} from "@planchie/core";
import type { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * GET   /api/notifications/preferences — the caller's channel preferences.
 * PATCH /api/notifications/preferences — update channel, category and
 *       quiet-hours preferences (ST03).
 *
 * Owner-scoped: the user id comes from the session, never the request body.
 * In-app notifications are always on and are not a toggle.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const preference = await getMyNotificationPreference(user.userId);
  return NextResponse.json({ preference });
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "BAD_REQUEST", message_fa: "درخواست نامعتبر است" },
      { status: 400 },
    );
  }
  try {
    const preference = await updateMyNotificationPreference(
      user.userId,
      body as z.input<typeof updatePreferenceInput>,
    );
    return NextResponse.json({ preference });
  } catch {
    return NextResponse.json(
      { code: "INVALID", message_fa: "مقدار نامعتبر است" },
      { status: 400 },
    );
  }
}
