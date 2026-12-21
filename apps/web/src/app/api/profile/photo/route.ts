import { NextResponse } from "next/server";
import {
  PHOTO_MAX_BYTES,
  deleteProfilePhoto,
  getProfilePhoto,
  rateLimitCheck,
  uploadProfilePhoto,
} from "@planchie/core";
import { Errors } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { logger } from "@/lib/logger";

/** SE05 — photo uploads are expensive (decode + strip); cap per user. */
const PHOTO_UPLOAD_LIMIT = 10;
const PHOTO_UPLOAD_WINDOW_MS = 60 * 1000;

/**
 * Owner-scoped profile photo endpoint.
 *
 *  GET  /api/profile/photo — serve the signed-in owner's own photo bytes.
 *  POST /api/profile/photo — upload (multipart `file`); validates + EXIF-strips.
 *  DELETE /api/profile/photo — remove the uploaded photo.
 *
 * The photo is NEVER served from a public static path and NEVER for another
 * user id — the route always resolves the owner from the session cookie, so
 * there is no IDOR surface. Cache is private + no-store.
 */

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const photo = await getProfilePhoto(user.userId);
  if (!photo) {
    return new NextResponse(null, { status: 404 });
  }
  return new NextResponse(new Uint8Array(photo.data), {
    status: 200,
    headers: {
      "Content-Type": photo.mime,
      "Content-Length": String(photo.data.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای بارگذاری عکس باید وارد شوی" },
      { status: 401 },
    );
  }

  // SE05 — check the limit BEFORE reading/decoding the body.
  const rate = rateLimitCheck(`photo:upload:${user.userId}`, PHOTO_UPLOAD_LIMIT, PHOTO_UPLOAD_WINDOW_MS);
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
  // Reject oversized uploads before reading the whole body into memory.
  if (file.size >= PHOTO_MAX_BYTES) {
    return NextResponse.json(
      { code: "TOO_LARGE", message_fa: "حجم تصویر باید کمتر از ۱ مگابایت باشد" },
      { status: 413 },
    );
  }

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const result = await uploadProfilePhoto(user.userId, bytes);
    if (!result.ok) {
      return NextResponse.json(
        { code: result.error.toUpperCase(), message_fa: result.message },
        { status: 400 },
      );
    }
    return NextResponse.json({ ok: true, meta: result.meta });
  } catch (err) {
    logger.error({ err, userId: user.userId }, "profile photo upload failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام بارگذاری عکس" },
      { status: 500 },
    );
  }
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  await deleteProfilePhoto(user.userId);
  return NextResponse.json({ ok: true });
}
