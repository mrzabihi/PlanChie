import { NextResponse } from "next/server";
import { checkUsername, rateLimitAllow, setUsername } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * PR04 — shareable handle (username).
 *
 * GET  /api/profile/username?value=...      → availability check for the caller
 * PUT  /api/profile/username { username }   → claim / change the caller's handle
 * POST /api/profile/username { username }   → same as PUT (alias)
 *
 * Owner-scoped: a guest gets 401; the handle is always written to the caller's
 * own account. Canonicalization + uniqueness live in `@planchie/core`; the
 * `user_handle_uq` unique index is the final authority, so two concurrent
 * claims resolve to exactly one 200 and one 409 with suggestions.
 *
 * Responses are `private, no-store` so a stale availability answer is never
 * served from a shared cache.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };
const CHECK_LIMIT = 60;
const CHECK_WINDOW_MS = 60 * 1000;
const SET_LIMIT = 10;
const SET_WINDOW_MS = 60 * 1000;

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای بررسی نام کاربری باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  if (!rateLimitAllow(`username:check:${user.userId}`, CHECK_LIMIT, CHECK_WINDOW_MS)) {
    return NextResponse.json(
      { code: "RATE_LIMITED", message_fa: "کمی صبر کن و دوباره تلاش کن" },
      { status: 429, headers: NO_STORE },
    );
  }
  try {
    const raw = new URL(request.url).searchParams.get("value") ?? "";
    const result = await checkUsername(user.userId, raw);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "username check failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}

async function saveUsername(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ذخیرهٔ نام کاربری باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }
  if (!rateLimitAllow(`username:set:${user.userId}`, SET_LIMIT, SET_WINDOW_MS)) {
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

  const raw =
    typeof body === "object" && body !== null && "username" in body
      ? (body as { username?: unknown }).username
      : undefined;
  if (typeof raw !== "string") {
    return NextResponse.json(
      { code: "BAD_REQUEST", message_fa: "نام کاربری را وارد کن" },
      { status: 400, headers: NO_STORE },
    );
  }

  try {
    const result = await setUsername(user.userId, raw);
    if (result.ok) {
      return NextResponse.json(
        { ok: true, canonical: result.canonical, display: result.display },
        { headers: NO_STORE },
      );
    }
    if (result.status === "taken") {
      return NextResponse.json(
        {
          code: "CONFLICT",
          message_fa: "این نام کاربری قبلاً گرفته شده است",
          suggestions: result.suggestions,
        },
        { status: 409, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      {
        code: "VALIDATION_FAILED",
        message_fa: result.message ?? "نام کاربری معتبر نیست",
        error: result.error,
      },
      { status: 422, headers: NO_STORE },
    );
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err }, "username set failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function PUT(request: Request) {
  return saveUsername(request);
}

export async function POST(request: Request) {
  return saveUsername(request);
}
