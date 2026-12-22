import { NextResponse } from "next/server";
import { deleteAccount, verifyReauthToken } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { clearSessionCookie } from "@/lib/auth/cookies";
import { clearReauthCookie, readReauthCookie } from "@/lib/auth/reauth-cookie";
import { logger } from "@/lib/logger";

/**
 * DELETE /api/account — self-service account deletion (privacy right, §7).
 *
 * Sensitive action (ST08): requires a fresh-auth proof (see
 * /api/account/reauth). Without a valid, unexpired proof bound to the signed-in
 * user the request is refused with 403 and nothing is deleted.
 *
 * Immediate soft-delete (status="deleted", deletedAt) + revoke of all
 * sessions. The session and reauth cookies are cleared on the response. There
 * is no "undo" from the client, so the UI behind this route gates it behind an
 * explicit confirmation.
 */
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای حذف حساب باید وارد شوی" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  const proof = await readReauthCookie();
  if (!verifyReauthToken(proof, user.userId)) {
    return NextResponse.json(
      {
        code: "FORBIDDEN",
        message_fa: "برای حذف حساب باید هویتت را دوباره تأیید کنی",
      },
      { status: 403, headers: { "cache-control": "no-store" } },
    );
  }

  try {
    await deleteAccount(user.userId);
    await clearSessionCookie();
    await clearReauthCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error({ err, userId: user.userId }, "delete account failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام حذف حساب" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
