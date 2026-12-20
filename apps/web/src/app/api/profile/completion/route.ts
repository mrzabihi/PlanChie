import { NextResponse } from "next/server";
import { getProfileCompletion } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * PR02 — profile completion checklist (owner-scoped).
 *
 * Returns the server-side completion contract for the signed-in member: only
 * valid, saved fields count. National ID and sheba never score (they are not
 * part of the contract at all), and the optional step is never blocking.
 *
 * Responses are `private, no-store` so a stale checklist can never be served
 * from a shared cache after the owner saves a field.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن وضعیت تکمیل پروفایل باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const completion = await getProfileCompletion(user.userId);
    return NextResponse.json({ completion }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "profile completion read failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}
