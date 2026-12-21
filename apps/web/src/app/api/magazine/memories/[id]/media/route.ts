import { NextResponse } from "next/server";
import { AppError, Errors } from "@planchie/shared";
import { PHOTO_MAX_BYTES, rateLimitCheck, uploadMemoryMedia } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { buildMagazineActor } from "@/lib/magazine/server";
import { logger } from "@/lib/logger";

/** SE05 — memory photo uploads are expensive (decode + thumbnail); cap per user. */
const MEMORY_UPLOAD_LIMIT = 10;
const MEMORY_UPLOAD_WINDOW_MS = 60 * 1000;

/**
 * POST /api/magazine/memories/[id]/media — owner uploads a photo to a memory.
 *
 * Multipart `file`. Validates + EXIF-strips, derives a thumbnail, and appends
 * the photo to the PRIVATE media list only. Never publishes anything.
 */

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای بارگذاری عکس باید وارد شوی" },
      { status: 401 },
    );
  }

  const { id } = await params;

  // SE05 — check the limit BEFORE reading/decoding the body.
  const rate = rateLimitCheck(`memory:upload:${user.userId}`, MEMORY_UPLOAD_LIMIT, MEMORY_UPLOAD_WINDOW_MS);
  if (!rate.allowed) {
    return appErrorResponse(Errors.rateLimited(rate.retryAfterSeconds));
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { code: "BAD_REQUEST", message_fa: "درخواست نامعتبر است" },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { code: "NO_FILE", message_fa: "فایلی انتخاب نشده است" },
      { status: 400 },
    );
  }
  if (file.size >= PHOTO_MAX_BYTES) {
    return NextResponse.json(
      { code: "TOO_LARGE", message_fa: "حجم تصویر باید کمتر از ۱ مگابایت باشد" },
      { status: 413 },
    );
  }

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const media = await uploadMemoryMedia({ memoryId: id, bytes }, buildMagazineActor(user));
    return NextResponse.json({ ok: true, media });
  } catch (err) {
    if (err instanceof AppError) {
      return appErrorResponse(err);
    }
    logger.error({ err, memoryId: id }, "memory media upload failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام بارگذاری عکس" },
      { status: 500 },
    );
  }
}
