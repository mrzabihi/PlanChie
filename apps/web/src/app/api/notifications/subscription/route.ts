import { NextResponse } from "next/server";
import {
  listMyDeviceSubscriptions,
  registerDeviceSubscription,
  unregisterDeviceSubscription,
  type RegisterDeviceSubscriptionInput,
} from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET    /api/notifications/subscription — the caller's live push subscriptions.
 * POST   /api/notifications/subscription — register/refresh a Web Push
 *        subscription (endpoint + p256dh + auth) for the signed-in user.
 * DELETE /api/notifications/subscription — remove one subscription by endpoint.
 *
 * Owner-scoped: the user id comes from the session, never the request body.
 * The endpoint is the unique key, so re-subscribing the same browser re-attaches
 * it to the current user instead of creating a duplicate.
 *
 * Responses are `private, no-store` so a subscription list can never be served
 * from a shared cache.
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
    const subscriptions = await listMyDeviceSubscriptions(user.userId);
    return NextResponse.json({ subscriptions }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "device subscription read failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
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
    const result = await registerDeviceSubscription(
      user.userId,
      body as RegisterDeviceSubscriptionInput,
    );
    return NextResponse.json(result, { headers: NO_STORE });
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
    logger.error({ err }, "device subscription register failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function DELETE(request: Request) {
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
  const endpoint =
    typeof body === "object" && body !== null && "endpoint" in body
      ? (body as { endpoint?: unknown }).endpoint
      : undefined;
  if (typeof endpoint !== "string" || endpoint.trim().length === 0) {
    return NextResponse.json(
      { code: "INVALID", message_fa: "نشانی اشتراک معتبر نیست" },
      { status: 400, headers: NO_STORE },
    );
  }
  try {
    const result = await unregisterDeviceSubscription(user.userId, endpoint);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "device subscription remove failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}
