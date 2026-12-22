import { NextResponse } from "next/server";
import { issueReauthToken, verifyOtp } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { setReauthCookie } from "@/lib/auth/reauth-cookie";
import { logger } from "@/lib/logger";

/**
 * POST /api/account/reauth — fresh authentication for sensitive actions (ST08).
 *
 * The user proves they still control their account identifier by completing a
 * normal OTP challenge. The verified user id MUST equal the signed-in user;
 * a code for a different account is rejected. On success a short-lived
 * HMAC-signed proof cookie is set, which the export and delete routes require.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  try {
    const body = await req.json();
    const { userId } = await verifyOtp(body);
    if (userId !== user.userId) {
      return NextResponse.json(
        { code: "FORBIDDEN", message_fa: "این کد برای حساب فعلی تو نیست" },
        { status: 403, headers: { "cache-control": "no-store" } },
      );
    }
    await setReauthCookie(issueReauthToken(user.userId));
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "account reauth failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
