import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import { reviewPlan, type ReviewAction } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

const ACTIONS: readonly ReviewAction[] = ["approve", "request_revision", "reject"];

/**
 * POST /api/admin/review/[id] — curator/admin reviews a pending_review plan
 * (#30). Body: { action: "approve" | "request_revision" | "reject", note? }.
 * `note` is required for request_revision (validated in the use-case).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }
  if (user.role !== "curator" && user.role !== "admin") {
    return NextResponse.json(
      { code: "FORBIDDEN", message_fa: "فقط سردبیر یا مدیر می‌تواند پلن را بررسی کند." },
      { status: 403 },
    );
  }

  const { id } = await params;

  try {
    const body = (await req.json()) as { action?: unknown; note?: unknown };
    const action = body.action;
    if (typeof action !== "string" || !ACTIONS.includes(action as ReviewAction)) {
      return NextResponse.json(
        { code: "VALIDATION", message_fa: "action نامعتبر است." },
        { status: 400 },
      );
    }
    const note = typeof body.note === "string" ? body.note : undefined;
    const result = await reviewPlan(id, action as ReviewAction, note, {
      userId: user.userId,
      role: user.role,
      reviewWorlds: user.reviewWorlds,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err, planId: id }, "review plan failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
