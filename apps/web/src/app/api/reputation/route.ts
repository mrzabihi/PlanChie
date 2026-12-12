import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getRatingSummary,
  listMyRatings,
  submitRating,
  type RatingIdentity,
} from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { AppError } from "@planchie/shared";
import { logger } from "@/lib/logger";

/**
 * Reputation API (redesign epic Phase 2).
 *
 * GET  /api/reputation?identity=experience&target=<id>  → per-identity summary
 * GET  /api/reputation                                  → my submitted ratings
 * POST /api/reputation                                  → submit one rating
 *
 * The three identities are addressed explicitly; there is no combined score.
 * Eligibility (verified attendance) is enforced in the core use-case, not here.
 */

const identitySchema = z.enum(["experience", "organizer", "group"]);

const submitSchema = z.object({
  identity: identitySchema,
  targetId: z.string().min(1),
  scores: z.record(z.string(), z.number()),
  comment: z.string().max(1000).optional().nullable(),
  planId: z.string().optional().nullable(),
  occurrenceId: z.string().optional().nullable(),
  channelId: z.string().optional().nullable(),
  organizerId: z.string().optional().nullable(),
  proof: z
    .object({
      membershipStatus: z.enum(["checked_in", "attended"]),
      planId: z.string().min(1),
      occurrenceId: z.string().optional().nullable(),
      channelId: z.string().optional().nullable(),
      organizerId: z.string().optional().nullable(),
    })
    .nullable(),
});

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن امتیازها باید وارد شوی." },
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const identity = url.searchParams.get("identity");
  const target = url.searchParams.get("target");

  if (identity && target) {
    const parsed = identitySchema.safeParse(identity);
    if (!parsed.success) {
      return NextResponse.json(
        { code: "VALIDATION_FAILED", message_fa: "نوع امتیاز نامعتبر است." },
        { status: 422 },
      );
    }
    return NextResponse.json({
      summary: getRatingSummary(parsed.data as RatingIdentity, target),
    });
  }

  return NextResponse.json({ ratings: listMyRatings(user.userId) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ثبت امتیاز باید وارد شوی." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "بدنهٔ درخواست نامعتبر است." },
      { status: 422 },
    );
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "اطلاعات امتیاز نامعتبر است." },
      { status: 422 },
    );
  }

  try {
    const result = submitRating(user.userId, parsed.data);
    return NextResponse.json({ rating: result.rating, updated: result.updated });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, userId: user.userId }, "submit rating failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره هنگام ثبت امتیاز" },
      { status: 500 },
    );
  }
}
