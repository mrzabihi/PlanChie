import { NextResponse } from "next/server";
import { deleteSplitBill, updateSplitBill } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * PATCH  /api/plans/[id]/split/[billId] — edit a split bill (host-scoped).
 * DELETE /api/plans/[id]/split/[billId] — remove a split bill (host-scoped).
 *
 * Authorization is enforced in the usecase; a foreign bill id resolves to 404.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; billId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای ویرایش دنگ باید وارد شوی" },
      { status: 401 },
    );
  }

  const { id, billId } = await params;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const bill = await updateSplitBill(
      { userId: user.userId, role: user.role },
      billId,
      body as Parameters<typeof updateSplitBill>[2],
    );
    return NextResponse.json({ ok: true, bill });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id, billId }, "update split bill failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; billId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای حذف دنگ باید وارد شوی" },
      { status: 401 },
    );
  }

  const { id, billId } = await params;

  try {
    await deleteSplitBill({ userId: user.userId, role: user.role }, billId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id, billId }, "delete split bill failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
