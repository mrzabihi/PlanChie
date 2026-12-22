import { NextResponse } from "next/server";
import { requestOtp } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { appErrorResponse } from "@/lib/http/error-response";
import { logger } from "@/lib/logger";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = await requestOtp(body);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return appErrorResponse(err);
    }
    logger.error({ err }, "otp request failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
