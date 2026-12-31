import { NextResponse } from "next/server";
import { z } from "zod";
import { addStop, devRecordConfirmedDiscoverySuccess, listPlanStops, rateLimitCheck } from "@planchie/core";
import { AppError, Errors } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { clientIp } from "@/lib/http/client-ip";
import { logger } from "@/lib/logger";

/**
 * D08 — plan stops (add-to-plan).
 *
 * GET  /api/plans/[id]/stops — the plan's stops (host only).
 * POST /api/plans/[id]/stops — add a discovery record as a stop (host only).
 *
 * The caller is always the session user; hostId / plan status / session state
 * are derived server-side by the use-case, never trusted from the body. The
 * write is idempotent on (plan, source kind, source id, occurrence) and never
 * buys a ticket, takes capacity, or invites anyone.
 */
const NO_STORE = { "Cache-Control": "private, no-store" };
const LIMIT = 30;
const WINDOW_MS = 60 * 1000;

const sourceSchema = z.object({
  kind: z.enum(["event", "plan", "venue"]),
  id: z.string().min(1).max(200),
  occurrenceId: z.string().min(1).max(200).nullable().optional(),
  venueId: z.string().min(1).max(200).nullable().optional(),
});

const addStopSchema = z.object({
  planVersion: z.number().int().min(0),
  source: sourceSchema,
  title: z.string().min(1).max(300),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  expectedSessionStartsAt: z.string().datetime().nullable().optional(),
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن توقف‌های پلن باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  const { id } = await params;
  try {
    const stops = await listPlanStops({ userId: user.userId, planId: id });
    return NextResponse.json({ stops }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err, planId: id, userId: user.userId }, "list plan stops failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام خواندن توقف‌ها" },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای افزودن به پلن باید وارد شوی" },
      { status: 401, headers: NO_STORE },
    );
  }

  const rate = rateLimitCheck(
    `plans:stops:${user.userId}:${clientIp(req)}`,
    LIMIT,
    WINDOW_MS,
  );
  if (!rate.allowed) {
    return appErrorResponse(Errors.rateLimited(rate.retryAfterSeconds));
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "درخواست نامعتبر است" },
      { status: 422, headers: NO_STORE },
    );
  }

  const parsed = addStopSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "اطلاعات توقف معتبر نیست" },
      { status: 422, headers: NO_STORE },
    );
  }

  const { id } = await params;
  try {
    const result = await addStop({
      userId: user.userId,
      planId: id,
      planVersion: parsed.data.planVersion,
      source: {
        kind: parsed.data.source.kind,
        id: parsed.data.source.id,
        occurrenceId: parsed.data.source.occurrenceId ?? null,
        venueId: parsed.data.source.venueId ?? null,
      },
      title: parsed.data.title,
      startsAt: parsed.data.startsAt ?? null,
      endsAt: parsed.data.endsAt ?? null,
      expectedSessionStartsAt: parsed.data.expectedSessionStartsAt ?? null,
    });
    // D07 — `plan_stop_added` is a success event: recorded only after the
    // server confirmed the write (`result.created`), never on a retry that
    // returned the existing stop. The dedup key is hashed before storage.
    devRecordConfirmedDiscoverySuccess(
      "plan_stop_added",
      result.created,
      { origin: "/discover", kind: parsed.data.source.kind },
      `plan_stop_added:${id}:${parsed.data.source.kind}:${parsed.data.source.id}:${parsed.data.source.occurrenceId ?? ""}`,
    );
    return NextResponse.json(result, {
      status: result.created ? 201 : 200,
      headers: NO_STORE,
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus, headers: NO_STORE });
    }
    logger.error({ err, planId: id, userId: user.userId }, "add plan stop failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام افزودن به پلن" },
      { status: 500, headers: NO_STORE },
    );
  }
}
