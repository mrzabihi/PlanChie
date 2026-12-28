import { NextResponse } from "next/server";
import { devRecordDiscoveryEvent, rateLimitCheck } from "@planchie/core";
import { Errors } from "@planchie/shared";
import { appErrorResponse } from "@/lib/http/error-response";
import { clientIp } from "@/lib/http/client-ip";

/**
 * POST /api/discovery/events — discovery analytics ingest (D04/D07).
 *
 * Public by design: discovery browsing works without signup (non-negotiable
 * #4), so a guest view/filter/marker event must be recordable without a
 * session. The endpoint is rate-limited per IP and accepts only the nine
 * allowlisted event names through `sanitizeEvent` (forbidden keys — raw query
 * text, contact info, precise location, private ids — reject the whole event).
 *
 * Success events (plan_stop_added, join_requested, booking_confirmed) are
 * REFUSED here: they are recorded only from the server-confirmed write routes
 * (POST /api/plans/[id]/stops, POST /api/plans/[id]/join, POST /api/tickets),
 * so a client retry can never inflate a success count.
 */
export const dynamic = "force-dynamic";

const LIMIT = 120;
const WINDOW_MS = 60 * 1000;
const MAX_BATCH = 20;

interface IncomingEvent {
  name?: unknown;
  payload?: unknown;
  dedupKey?: unknown;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export async function POST(req: Request) {
  const rate = rateLimitCheck(
    `discovery:events:${clientIp(req)}`,
    LIMIT,
    WINDOW_MS,
  );
  if (!rate.allowed) {
    return appErrorResponse(Errors.rateLimited(rate.retryAfterSeconds));
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "درخواست نامعتبر است" },
      { status: 422 },
    );
  }

  const incoming: IncomingEvent[] = Array.isArray(body)
    ? (body as IncomingEvent[]).slice(0, MAX_BATCH)
    : isRecord(body)
      ? [body as IncomingEvent]
      : [];

  let accepted = 0;
  let rejected = 0;
  for (const raw of incoming) {
    if (!isRecord(raw) || typeof raw.name !== "string") {
      rejected += 1;
      continue;
    }
    const payload = isRecord(raw.payload) ? raw.payload : {};
    const dedupKey = typeof raw.dedupKey === "string" ? raw.dedupKey : undefined;
    const ok = devRecordDiscoveryEvent({ name: raw.name, payload, dedupKey });
    if (ok) accepted += 1;
    else rejected += 1;
  }

  return NextResponse.json(
    { accepted, rejected },
    { status: 202, headers: { "Cache-Control": "no-store" } },
  );
}
