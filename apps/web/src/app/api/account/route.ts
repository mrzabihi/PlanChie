import { NextResponse } from "next/server";
import { deleteAccount } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { clearSessionCookie } from "@/lib/auth/cookies";
import { logger } from "@/lib/logger";

/**
 * DELETE /api/account — self-service account deletion (privacy right, §7).
 *
 * Immediate soft-delete (status="deleted", deletedAt) + revoke of all
 * sessions. The session cookie is cleared on the response. There is no
 * "undo" from the client, so the UI behind this route gates it behind an
 * explicit confirmation.
 */
export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای حذف حساب باید وارد شوی." },
      { status: 401 },
    );
  }

  try {
    await deleteAccount(user.userId);
    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error({ err, userId: user.userId }, "delete account failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام حذف حساب" },
      { status: 500 },
    );
  }
}
