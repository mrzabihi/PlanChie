import { NextResponse } from "next/server";
import { z } from "zod";
import { setPlanVisibility } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * POST /api/plans/[id]/visibility — SR06: host or admin flips a live plan's
 * visibility (e.g. public → private) immediately. The plan keeps its status
 * and published_at; every discovery/search surface filters on visibility at
 * read time, so the plan disappears from the very next read.
 */
const visibilitySchema = z.object({
  visibility: z.enum(["public", "private", "confidential"]),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای تغییر وضعیت نمایش پلن باید وارد شوی" },
      { status: 401 },
    );
  }

  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "اطلاعات درخواست معتبر نیست" },
      { status: 422 },
    );
  }

  const parsed = visibilitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "وضعیت نمایش نامعتبر است" },
      { status: 422 },
    );
  }

  try {
    const result = await setPlanVisibility(id, parsed.data.visibility, {
      userId: user.userId,
      role: user.role,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "set plan visibility failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
