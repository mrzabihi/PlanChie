import { NextResponse } from "next/server";
import {
  getMyNotificationPreference,
  updateMyNotificationPreference,
  type updatePreferenceInput,
} from "@planchie/core";
import { AppError } from "@planchie/shared";
import type { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET   /api/notifications/preferences — the caller's channel preferences.
 * PATCH /api/notifications/preferences — update channel, category and
 *       quiet-hours preferences (ST03).
 *
 * Owner-scoped: the user id comes from the session, never the request body.
 * In-app notifications are always on and are not a toggle.
 *
 * Responses are `private, no-store` so a stale preference can never be served
 * from a shared cache after the owner changes it.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای مدیریت اعلان‌ها باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const preference = await getMyNotificationPreference(user.userId);
    return NextResponse.json({ preference }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "notification preference read failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای مدیریت اعلان‌ها باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "BAD_REQUEST", message_fa: "درخواست نامعتبر است" },
      { status: 400, headers: NO_STORE },
    );
  }
  try {
    const preference = await updateMyNotificationPreference(
      user.userId,
      body as z.input<typeof updatePreferenceInput>,
    );
    return NextResponse.json({ preference }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    if (err instanceof Error && err.name === "ZodError") {
      return NextResponse.json(
        { code: "INVALID", message_fa: "مقدار نامعتبر است" },
        { status: 400, headers: NO_STORE },
      );
    }
    logger.error({ err }, "notification preference update failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}
