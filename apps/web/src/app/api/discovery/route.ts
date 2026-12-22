import { NextResponse } from "next/server";
import { collectDiscoveryPlans, parseDiscoveryFilters, rateLimitAllow } from "@planchie/core";
import { AppError, Errors } from "@planchie/shared";
import { withPlanArtList } from "@/lib/plan-art";

export const dynamic = "force-dynamic";

/**
 * GET /api/discovery — «الان این دور و بر چه خبره؟»
 *
 * Query:
 *   when    = now | tonight | week | soon   (time lens)
 *   lat,lng + radiusKm                     («اطراف من» — bbox, hard)
 *   world                                    (one of 7 worlds, hard)
 *   freeOnly = 1                             (hard)
 *   limit                                    (ranking cap)
 *
 * Response carries counts per bucket over the visible universe, the filtered
 * ranked items, and an honest mode/notice. Demo data is always tagged
 * (demo:true, source:"planchie-demo") so the UI can badge it.
 *
 * Rate-limited per client IP (SE05): the search path is anonymous and must not
 * be an unbounded cost sink. The limiter is process-local (parity with OTP and
 * invite unlock; a multi-instance deployment backs it with Redis per ADR-0013).
 */

const DISCOVERY_LIMIT = 120;
const DISCOVERY_WINDOW_MS = 60 * 1000;

function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0];
    if (first) return first.trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

export async function GET(req: Request) {
  try {
    const ip = clientIp(req);
    if (!rateLimitAllow(`discovery:ip:${ip}`, DISCOVERY_LIMIT, DISCOVERY_WINDOW_MS)) {
      throw Errors.rateLimited();
    }
    const filters = parseDiscoveryFilters(new URL(req.url).searchParams);
    const raw = collectDiscoveryPlans(filters, Date.now());
    // RG02 — resolve each plan's persisted sticker choice to a public URL on
    // the server so the client never bundles the sticker index.
    const result = { ...raw, items: withPlanArtList(raw.items) };
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    throw err;
  }
}