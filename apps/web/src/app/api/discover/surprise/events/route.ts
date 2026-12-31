import { NextResponse } from "next/server";
import { rateLimitCheck } from "@planchie/core";
import {
  recordWheelCardView,
  recordWheelResultOpen,
} from "@planchie/core/discovery/surprise-wheel";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { clientIp } from "@/lib/http/client-ip";
import { Errors } from "@planchie/shared";

/**
 * POST /api/discover/surprise/events — wheel analytics (directive §7.3).
 *
 * Two events only, both deduped server-side so a refresh, a route change or a
 * return to the page never counts the same view/spin twice:
 *   • card_view   — the wheel card was shown (deduped per placement + client key)
 *   • result_open — the owner opened a revealed result (deduped per spinId)
 *
 * The client never sends a winner, weight or value here.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rate = rateLimitCheck(`surprise:events:${clientIp(req)}`, 120, 60_000);
  if (!rate.allowed) {
    return appErrorResponse(Errors.rateLimited(rate.retryAfterSeconds));
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return appErrorResponse(Errors.invalid("درخواست نامعتبر است"));
  }

  const type = typeof body.type === "string" ? body.type : "";
  const user = await getCurrentUser();

  if (type === "card_view") {
    const placement = body.placement === "home" || body.placement === "discover" ? body.placement : null;
    const clientKey = typeof body.clientKey === "string" ? body.clientKey : "";
    if (!placement) return appErrorResponse(Errors.invalid("محل نمایش نامعتبر است"));
    const recorded = recordWheelCardView(placement, clientKey);
    return NextResponse.json({ recorded }, { headers: { "Cache-Control": "private, no-store" } });
  }

  if (type === "result_open") {
    const spinId = typeof body.spinId === "string" ? body.spinId : "";
    if (!spinId) return appErrorResponse(Errors.invalid("شناسهٔ چرخش نامعتبر است"));
    const recorded = recordWheelResultOpen(spinId, { userId: user?.userId ?? null });
    return NextResponse.json({ recorded }, { headers: { "Cache-Control": "private, no-store" } });
  }

  return appErrorResponse(Errors.invalid("نوع رویداد نامعتبر است"));
}
