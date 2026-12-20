import { NextResponse } from "next/server";
import { createSplitBill, listSplitBillsForPlan } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET  /api/plans/[id]/split — the host's split bills for one plan.
 * POST /api/plans/[id]/split — record a split bill (host-scoped).
 *
 * Authorization is enforced in the usecase (`assertPlanHost`): a foreign plan
 * id resolves to 404, a non-host to 403. Payment information is encrypted at
 * rest and only a masked form is returned. A host-recorded entry is always
 * `confirmation: "manual"` — never a gateway confirmation.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن دنگ‌ها باید وارد شوی" },
      { status: 401 },
    );
  }

  const { id } = await params;

  try {
    const bills = await listSplitBillsForPlan({ userId: user.userId, role: user.role }, id);
    return NextResponse.json({ ok: true, bills });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "list split bills failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ثبت دنگ باید وارد شوی" },
      { status: 401 },
    );
  }

  const { id } = await params;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    // The usecase's zod schema is the validator; the plan id comes from the
    // path (never trusted from the body) so a caller cannot target another plan.
    const bill = await createSplitBill(
      { userId: user.userId, role: user.role },
      id,
      body as Parameters<typeof createSplitBill>[2],
    );
    return NextResponse.json({ ok: true, bill }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "create split bill failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
