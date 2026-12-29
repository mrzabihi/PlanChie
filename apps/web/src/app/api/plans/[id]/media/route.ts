import { NextResponse } from "next/server";
import { AppError, Errors } from "@planchie/shared";
import {
  PHOTO_MAX_BYTES,
  rateLimitCheck,
  uploadPlanMedia,
  listPlanMedia,
  setPlanThumbnail,
  updateDraftPlan,
} from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { logger } from "@/lib/logger";

/**
 * GET  /api/plans/[id]/media — the host's ordered gallery for a plan.
 * POST /api/plans/[id]/media — host uploads a photo (multipart `file`).
 *
 * Upload validates + EXIF-strips, derives a thumbnail, appends to the gallery,
 * and — when the plan has no upload cover yet — sets it as the cover. It never
 * publishes anything. Only the host may upload (foreign id → 404).
 */

export const runtime = "nodejs";

const PLAN_UPLOAD_LIMIT = 20;
const PLAN_UPLOAD_WINDOW_MS = 60 * 1000;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن تصاویر پلن باید وارد شوی" },
      { status: 401 },
    );
  }
  const { id } = await params;
  return NextResponse.json({ ok: true, media: listPlanMedia(id) });
}

/**
 * PATCH /api/plans/[id]/media — host sets the cover and/or thumbnail.
 * Body: `{ coverId?: string | null, thumbId?: string | null }`.
 * `coverId` updates `artChoice` (upload key or auto); `thumbId` sets the
 * explicit thumbnail media id (null clears it → falls back to the cover).
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای تغییر تصاویر پلن باید وارد شوی" },
      { status: 401 },
    );
  }
  const { id } = await params;
  let body: { coverId?: string | null; thumbId?: string | null };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ code: "BAD_REQUEST", message_fa: "درخواست نامعتبر است" }, { status: 400 });
  }

  try {
    if (body.coverId !== undefined) {
      const artChoice = body.coverId
        ? ({ kind: "upload", key: body.coverId } as const)
        : ({ kind: "auto" } as const);
      await updateDraftPlan(id, { artChoice }, { userId: user.userId });
    }
    if (body.thumbId !== undefined) {
      setPlanThumbnail(id, body.thumbId, { userId: user.userId });
    }
    return NextResponse.json({ ok: true, media: listPlanMedia(id) });
  } catch (err) {
    if (err instanceof AppError) return appErrorResponse(err);
    logger.error({ err, planId: id }, "plan media patch failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}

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
  const rate = rateLimitCheck(`plan:media:${user.userId}`, PLAN_UPLOAD_LIMIT, PLAN_UPLOAD_WINDOW_MS);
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
    const media = await uploadPlanMedia({ planId: id, bytes }, { userId: user.userId });
    return NextResponse.json({ ok: true, media });
  } catch (err) {
    if (err instanceof AppError) {
      return appErrorResponse(err);
    }
    logger.error({ err, planId: id }, "plan media upload failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام بارگذاری عکس" },
      { status: 500 },
    );
  }
}
