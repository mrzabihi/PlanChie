import { NextResponse } from "next/server";
import { getMyLocationConsent, updateMyLocationConsent } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * ST09 — owner-scoped precise-location consent.
 *
 * GET   — the caller's consent (default false).
 * PATCH — explicit opt-in/opt-out (`{ consent: boolean }`).
 *
 * The product never turns GPS on automatically; the city is changed manually.
 * A guest gets 401; responses are `private, no-store`.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن مجوز مکان باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const view = await getMyLocationConsent(user.userId);
    return NextResponse.json(view, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "location consent read failed");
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
      { code: "UNAUTHENTICATED", message_fa: "برای تغییر مجوز مکان باید وارد شوی" },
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
    const view = await updateMyLocationConsent(
      user.userId,
      body as Parameters<typeof updateMyLocationConsent>[1],
    );
    return NextResponse.json(view, { headers: NO_STORE });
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
    logger.error({ err }, "location consent update failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}
