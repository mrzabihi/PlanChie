import { NextResponse } from "next/server";
import { createDiscountCode, listDiscountCodesForPlan } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * GET  /api/plans/[id]/discounts — the host's discount codes for one plan.
 * POST /api/plans/[id]/discounts — create a code (host-scoped).
 *
 * Authorization is enforced in the usecase (`assertPlanHost`): a foreign plan
 * id resolves to 404, a non-host to 403. Payment stays R5-gated — a code only
 * reduces an order's payable amount; it never charges or issues a ticket.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن کدهای تخفیف باید وارد شوی" },
      { status: 401 },
    );
  }

  const { id } = await params;

  try {
    const codes = await listDiscountCodesForPlan(
      { userId: user.userId, role: user.role },
      id,
    );
    return NextResponse.json({ ok: true, codes });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "list discount codes failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ساخت کد تخفیف باید وارد شوی" },
      { status: 401 },
    );
  }

  const { id } = await params;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    // The usecase's zod schema is the validator; the plan id comes from the
    // path (never trusted from the body) so a caller cannot target another plan.
    const result = await createDiscountCode(
      { userId: user.userId, role: user.role },
      { ...body, planId: id } as Parameters<typeof createDiscountCode>[1],
    );
    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "create discount code failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
