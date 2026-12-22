import { NextResponse } from "next/server";
import {
  collectDiscoveryPlans,
  parseDiscoveryFilters,
  parseSearchScope,
  rateLimitCheck,
  searchTyped,
  SEARCH_RESULT_TYPES,
} from "@planchie/core";
import { AppError, Errors } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

const SEARCH_LIMIT = 60;
const SEARCH_WINDOW_MS = 60 * 1000;

function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0];
    if (first) return first.trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

/**
 * Public, rate-limited typed search endpoint (SR02 + SR04).
 *
 * Returns three independent groups — plans, channels and topics — each with
 * its own count, items and signed cursor. `@term` searches channels only,
 * `#term` searches topics only. The «did you mean» correction is only ever a
 * token that already exists in the result vocabulary.
 */
export async function GET(req: Request) {
  try {
    const ip = clientIp(req);
    // SE05 — checked before any search work; a blocked caller gets a visible
    // Retry-After (header + details) and recovers once the window passes.
    const rate = rateLimitCheck(`search:ip:${ip}`, SEARCH_LIMIT, SEARCH_WINDOW_MS);
    if (!rate.allowed) {
      throw Errors.rateLimited(rate.retryAfterSeconds);
    }
    const sp = new URL(req.url).searchParams;
    const filters = parseDiscoveryFilters(sp);
    const rawQuery = (filters.q ?? "").trim();
    const scope = parseSearchScope(sp.get("scope"));
    const cursor = sp.get("cursor");
    const limitRaw = Number(sp.get("limit"));
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : undefined;

    // SR09 — the cursor is bound to the viewer: a cursor issued to one
    // account cannot be replayed by another (guests share the empty key).
    const user = await getCurrentUser();
    const typed = searchTyped({
      query: rawQuery,
      scope,
      cursor,
      limit,
      viewerKey: user?.userId ?? null,
      now: Date.now(),
    });

    const items = SEARCH_RESULT_TYPES.flatMap((type) => typed.groups[type].items);
    const count = SEARCH_RESULT_TYPES.reduce((sum, type) => sum + typed.groups[type].count, 0);

    // Discovery notice (e.g. demo-data disclosure) stays attached to the plan
    // group so the UI can show it without a second request.
    const discovery = collectDiscoveryPlans(filters, Date.now());

    return NextResponse.json(
      {
        query: typed.query,
        scope: typed.scope,
        count,
        suggestion: typed.suggestion,
        groups: typed.groups,
        items,
        notice_fa: discovery.notice_fa,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof AppError) {
      return appErrorResponse(err);
    }
    // SR08 — an unexpected failure is a JSON 500 (never an HTML error page),
    // so the client can tell «error» apart from «no results» and «rate limited».
    logger.error({ err }, "search failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "جست‌وجو انجام نشد؛ دوباره تلاش کن" },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
