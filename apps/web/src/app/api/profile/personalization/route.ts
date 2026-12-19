import { NextResponse } from "next/server";
import { getMyPersonalization, updateMyPersonalization } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * ST07 — personalization consent and chosen worlds.
 *
 * Owner-scoped: the caller can only read or change their OWN consent and
 * interests. Consent is OFF by default; with consent off the response reports
 * no interests so a shared device falls back to the generic recommendation.
 *
 * Responses are `private, no-store` so a stale consent can never be served
 * from a shared cache after the owner changes it.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای مدیریت شخصی‌سازی باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const personalization = await getMyPersonalization(user.userId);
    return NextResponse.json({ personalization }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "personalization read failed");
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
      { code: "UNAUTHENTICATED", message_fa: "برای مدیریت شخصی‌سازی باید وارد شوی" },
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
    const personalization = await updateMyPersonalization(
      user.userId,
      body as Parameters<typeof updateMyPersonalization>[1],
    );
    return NextResponse.json({ personalization }, { headers: NO_STORE });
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
    logger.error({ err }, "personalization update failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}
