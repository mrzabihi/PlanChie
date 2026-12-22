import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createPassportShare,
  listPassportShares,
  previewPassportShare,
  rateLimitAllow,
  revokePassportShare,
  SHARE_ALLOWLIST_FIELDS,
} from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * PS07 — «یک یادگاری را امن به اشتراک بگذارم».
 *
 * GET    /api/passport/shares — owner-scoped list (never includes the token).
 * POST   /api/passport/shares — preview (dryRun) or create a share link.
 * DELETE /api/passport/shares — revoke a share link by id (owner-scoped).
 *
 * The card is a REDACTED snapshot built from an explicit allowlist — never
 * invite data, birth date, QR, exact address, phone, email, or national id.
 * The raw token is returned ONCE at creation and never persisted.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

const SHARE_LIMIT = 30;
const SHARE_WINDOW_MS = 60 * 1000;

const allowlistSchema = z.array(z.enum(SHARE_ALLOWLIST_FIELDS)).max(SHARE_ALLOWLIST_FIELDS.length);

const createSchema = z.object({
  planId: z.string().min(1).max(200),
  allowlist: allowlistSchema.optional(),
  expiresAt: z.string().datetime().optional(),
  dryRun: z.boolean().optional(),
});

const revokeSchema = z.object({
  shareId: z.string().min(1).max(200),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن لینک‌های اشتراک باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  try {
    const shares = await listPassportShares(user.userId);
    return NextResponse.json({ shares }, { headers: NO_STORE });
  } catch (err) {
    logger.error({ err, userId: user.userId }, "passport shares list failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام خواندن لینک‌های اشتراک" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ساختن لینک اشتراک باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  if (!rateLimitAllow(`passport:share:${user.userId}`, SHARE_LIMIT, SHARE_WINDOW_MS)) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message_fa: "کمی صبر کن و دوباره تلاش کن" },
      { status: 429, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "BAD_REQUEST", message_fa: "درخواست نامعتبر است" },
      { status: 400, headers: NO_STORE },
    );
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "اطلاعات درخواست معتبر نیست" },
      { status: 422, headers: NO_STORE },
    );
  }

  try {
    if (parsed.data.dryRun) {
      const preview = await previewPassportShare({
        userId: user.userId,
        planId: parsed.data.planId,
        allowlist: parsed.data.allowlist,
      });
      return NextResponse.json({ preview }, { headers: NO_STORE });
    }

    const created = await createPassportShare({
      userId: user.userId,
      planId: parsed.data.planId,
      allowlist: parsed.data.allowlist,
      expiresAt: parsed.data.expiresAt ?? null,
    });
    return NextResponse.json(
      { share: created.share, token: created.token, path: created.path },
      { headers: NO_STORE },
    );
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err, userId: user.userId }, "passport share create failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام ساختن لینک اشتراک" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ابطال لینک اشتراک باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  if (!rateLimitAllow(`passport:share:${user.userId}`, SHARE_LIMIT, SHARE_WINDOW_MS)) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message_fa: "کمی صبر کن و دوباره تلاش کن" },
      { status: 429, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "BAD_REQUEST", message_fa: "درخواست نامعتبر است" },
      { status: 400, headers: NO_STORE },
    );
  }

  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "اطلاعات درخواست معتبر نیست" },
      { status: 422, headers: NO_STORE },
    );
  }

  try {
    const share = await revokePassportShare({
      userId: user.userId,
      shareId: parsed.data.shareId,
    });
    return NextResponse.json({ share }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err, userId: user.userId }, "passport share revoke failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام ابطال لینک اشتراک" },
      { status: 500, headers: NO_STORE },
    );
  }
}
