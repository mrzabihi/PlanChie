import { NextResponse } from "next/server";
import { parseDiscoveryFilters, rateLimitCheck } from "@planchie/core";
import { startSpin } from "@planchie/core/discovery/surprise-wheel";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { clientIp } from "@/lib/http/client-ip";
import { Errors, AppError } from "@planchie/shared";

/**
 * POST /api/discover/surprise/spins — start a spin.
 *
 * The client sends ONLY the frozen discovery filters and an `Idempotency-Key`
 * header. It never sends a winner type, weight, value or winner id. The server
 * selects the winner, records the spin with `revealAt = now + 5000ms`, and
 * returns only the spin id + timing — never the result before reveal.
 *
 * Identity comes from the server session; a guest may spin for content when
 * discovery allows it, but never for a gift.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const rate = rateLimitCheck(`surprise:spins:${clientIp(req)}`, 30, 60_000);
  if (!rate.allowed) {
    return appErrorResponse(Errors.rateLimited(rate.retryAfterSeconds));
  }

  const idempotencyKey = req.headers.get("Idempotency-Key") ?? "";
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return appErrorResponse(Errors.invalid("کلید درخواست نامعتبر است"));
  }

  let body: unknown = {};
  try {
    const text = await req.text();
    body = text ? JSON.parse(text) : {};
  } catch {
    return appErrorResponse(Errors.invalid("درخواست نامعتبر است"));
  }

  // Accept only the frozen filter fields; ignore any winner/weight/value/id.
  const raw = (body ?? {}) as Record<string, unknown>;
  const sp = new URLSearchParams();
  const allowed = [
    "when",
    "date",
    "hour",
    "tz",
    "destination",
    "lat",
    "lng",
    "radiusKm",
    "world",
    "deliveryMode",
    "price",
    "freeOnly",
    "q",
    "city",
    "scope",
    "from",
    "to",
  ];
  for (const key of allowed) {
    const v = raw[key];
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      sp.set(key, String(v));
    }
  }
  if (Array.isArray(raw.kinds)) {
    for (const k of raw.kinds) if (typeof k === "string") sp.append("kinds", k);
  }
  if (Array.isArray(raw.interests)) {
    for (const k of raw.interests) if (typeof k === "string") sp.append("interests", k);
  }
  const filters = parseDiscoveryFilters(sp);
  const placement = raw.placement === "home" || raw.placement === "discover" ? raw.placement : undefined;

  const user = await getCurrentUser();
  try {
    const result = startSpin({
      filters,
      viewer: { userId: user?.userId ?? null },
      idempotencyKey,
      now: Date.now(),
      placement,
    });
    return NextResponse.json(result, {
      status: 201,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    if (err instanceof AppError) return appErrorResponse(err);
    throw err;
  }
}
