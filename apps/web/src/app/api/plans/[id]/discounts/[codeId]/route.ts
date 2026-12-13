import { NextResponse } from "next/server";
import { disableDiscountCode } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * DELETE /api/plans/[id]/discounts/[codeId] — disable a code (host-scoped).
 *
 * Codes are never hard-deleted: disabling keeps the redemption history intact
 * and is reversible by creating a new code. Authorization is enforced in the
 * usecase; a foreign code id resolves to 404.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; codeId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای غیرفعال‌کردن کد تخفیف باید وارد شوی" },
      { status: 401 },
    );
  }

  const { id, codeId } = await params;

  try {
    await disableDiscountCode({ userId: user.userId, role: user.role }, codeId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id, codeId }, "disable discount code failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
