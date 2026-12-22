import { NextResponse } from "next/server";
import { requestLoginMethodChange } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { readReauthCookie } from "@/lib/auth/reauth-cookie";
import { logger } from "@/lib/logger";

const NO_STORE = { "cache-control": "private, no-store" };

/**
 * POST /api/account/login-method/request — ST05 step 1.
 *
 * Requires a signed-in user AND a fresh-auth proof cookie (issued by
 * /api/account/reauth). Sends a one-time confirmation code to the NEW
 * identifier. No account state changes here.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای تغییر راه ورود باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const proof = await readReauthCookie();
    const result = await requestLoginMethodChange(user.userId, {
      ...(body && typeof body === "object" ? body : {}),
      freshAuthProof: proof,
    });
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "login method change request failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}
