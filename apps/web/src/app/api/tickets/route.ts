import { NextResponse } from "next/server";
import { devRecordConfirmedDiscoverySuccess, issueTicket, listMyTickets, rateLimitCheck } from "@planchie/core";
import { AppError, Errors } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { clientIp } from "@/lib/http/client-ip";

/**
 * GET  /api/tickets        — the caller's own tickets (no credentials).
 * POST /api/tickets        — issue (or return) a ticket for { planId }.
 *
 * A ticket is private: only the owner ever sees it, and the QR credential is
 * returned only from the single-ticket endpoint (`/api/tickets/[id]`), never
 * from a list.
 *
 * Rate-limited per user + IP (P0-3): ticket issuance is a write that can be
 * hammered, so the limit is checked before any work and a blocked caller gets
 * a visible Retry-After.
 */
const TICKET_LIMIT = 30;
const TICKET_WINDOW_MS = 60 * 1000;
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای دیدن بلیت‌ها باید وارد شوی" },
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
      { code: "UNAUTHENTICATED", message_fa: "برای دریافت بلیت باید وارد شوی" },
      { status: 401 },
    );
  }

  const rate = rateLimitCheck(
    `tickets:issue:${user.userId}:${clientIp(req)}`,
    TICKET_LIMIT,
    TICKET_WINDOW_MS,
  );
  if (!rate.allowed) {
    return appErrorResponse(Errors.rateLimited(rate.retryAfterSeconds));
  }

  let body: { planId?: unknown };
  try {
    body = (await req.json()) as { planId?: unknown };
  } catch {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "درخواست نامعتبر است" },
      { status: 422 },
    );
  }

  if (typeof body.planId !== "string" || !body.planId) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "شناسهٔ پلن لازم است" },
      { status: 422 },
    );
  }

  try {
    const ticket = await issueTicket({ planId: body.planId, userId: user.userId });
    // D07 — `booking_confirmed` is a success event: recorded only after the
    // server issued (or returned) a real ticket. `issueTicket` is idempotent
    // and returns the same ticket id on a retry, so the dedup key makes a
    // retry count once. The dedup key is hashed before storage.
    devRecordConfirmedDiscoverySuccess(
      "booking_confirmed",
      true,
      { origin: "/discover", kind: "plan" },
      `booking_confirmed:${ticket.id}`,
    );
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(
        { code: err.code, message_fa: err.message },
        { status: err.code === "NOT_FOUND" ? 404 : 422 },
      );
    }
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره؛ بعداً تلاش کن" },
      { status: 500 },
    );
  }
}
