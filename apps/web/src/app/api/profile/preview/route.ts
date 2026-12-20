import { NextResponse } from "next/server";
import { buildPublicProfileView } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * PR07 — «نمایش برای دیگران».
 *
 * Returns EXACTLY what an authorized visitor sees for the signed-in owner's
 * profile. The builder runs the same server-side visibility gate as every
 * visitor-facing read path (`getVisibilityForUser` + `applyIdentityVisibility`
 * with viewer = "other"), so a field the owner marked `private` is `null` in
 * this response — it never reaches the preview's HTML or API payload.
 *
 * Owner-scoped: the caller can only preview their OWN profile. Sensitive
 * identity data (national id, father name, email, phone) is never included.
 * `private, no-store` so a stale preview can never be served after a policy
 * change.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن نمای عمومی باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const preview = await buildPublicProfileView(user.userId);
    return NextResponse.json({ preview }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "public profile preview failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}
