import { NextResponse } from "next/server";
import {
  getAccountIdentity,
  getMyNotificationPreference,
  getUserProfile,
  listMyNotifications,
  listMyPlans,
  listUserSessions,
  verifyReauthToken,
} from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { readReauthCookie } from "@/lib/auth/reauth-cookie";
import { buildAccountExport } from "@/lib/account/export-payload";
import { logger } from "@/lib/logger";

/**
 * GET /api/account/export — download the caller's own data (ST08).
 *
 * Sensitive action: requires a fresh-auth proof (see /api/account/reauth).
 * Owner-scoped: every query uses the session's user id. Never includes
 * session tokens, hashes, OTPs, or other users' data.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دریافت داده باید وارد شوی" },
      { status: 401, headers: { "cache-control": "no-store" } },
    );
  }

  const proof = await readReauthCookie();
  if (!verifyReauthToken(proof, user.userId)) {
    return NextResponse.json(
      {
        code: "FORBIDDEN",
        message_fa: "برای دریافت داده باید هویتت را دوباره تأیید کنی",
      },
      { status: 403, headers: { "cache-control": "no-store" } },
    );
  }

  try {
    const [identity, profile, plans, notifications, preference, sessions] =
      await Promise.all([
        getAccountIdentity(user.userId),
        getUserProfile(user.userId),
        listMyPlans(user.userId),
        listMyNotifications(user.userId),
        getMyNotificationPreference(user.userId),
        listUserSessions(user.userId, user.sessionId),
      ]);

    const payload = buildAccountExport({
      exportedAt: new Date().toISOString(),
      account: identity,
      profile,
      plans,
      notifications,
      notificationPreference: preference,
      sessions,
    });

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'attachment; filename="planchie-data-export.json"',
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    logger.error({ err, userId: user.userId }, "account export failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام دریافت داده" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
