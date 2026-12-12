import { NextResponse } from "next/server";
import { issueTicket, listMyTickets } from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * GET  /api/tickets        — the caller's own tickets (no credentials).
 * POST /api/tickets        — issue (or return) a ticket for { planId }.
 *
 * A ticket is private: only the owner ever sees it, and the QR credential is
 * returned only from the single-ticket endpoint (`/api/tickets/[id]`), never
 * from a list.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن بلیت‌ها باید وارد شوی." },
      { status: 401 },
    );
  }
  const tickets = await listMyTickets(user.userId);
  return NextResponse.json({ tickets });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دریافت بلیت باید وارد شوی." },
      { status: 401 },
    );
  }

  let body: { planId?: unknown };
  try {
    body = (await req.json()) as { planId?: unknown };
  } catch {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "درخواست نامعتبر است." },
      { status: 422 },
    );
  }

  if (typeof body.planId !== "string" || !body.planId) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "شناسهٔ پلن لازم است." },
      { status: 422 },
    );
  }

  try {
    const ticket = await issueTicket({ planId: body.planId, userId: user.userId });
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(
        { code: err.code, message_fa: err.message },
        { status: err.code === "NOT_FOUND" ? 404 : 422 },
      );
    }
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره. بعداً تلاش کن." },
      { status: 500 },
    );
  }
}
