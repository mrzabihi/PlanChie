import { NextResponse } from "next/server";
import { createSession, verifyOtp } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { setSessionCookie } from "@/lib/auth/cookies";
import { logger } from "@/lib/logger";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { userId, isNewUser } = await verifyOtp(body);

    const { token } = await createSession(userId, {
      userAgent: req.headers.get("user-agent") ?? undefined,
    });
    await setSessionCookie(token);

    return NextResponse.json({ ok: true, isNewUser });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "otp verify failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
