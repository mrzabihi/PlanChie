import { NextResponse } from "next/server";
import {
  collectDiscoveryPlans,
  parseDiscoveryFilters,
  planSearchScore,
  rateLimitAllow,
  suggestQuery,
} from "@planchie/core";
import { AppError, Errors } from "@planchie/shared";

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
 * Public, rate-limited search endpoint (SR02).
 *
 * Returns the ranked plans for a free-text query plus an optional «did you
 * mean» correction. The correction is only ever a token that already exists
 * in the result vocabulary — it never invents a plan or a word.
 */
export async function GET(req: Request) {
  try {
    const ip = clientIp(req);
    if (!rateLimitAllow(`search:ip:${ip}`, SEARCH_LIMIT, SEARCH_WINDOW_MS)) {
      throw Errors.rateLimited();
    }
    const sp = new URL(req.url).searchParams;
    const filters = parseDiscoveryFilters(sp);
    const query = (filters.q ?? "").trim();
    const result = collectDiscoveryPlans(filters, Date.now());

    const items = result.items
      .map((plan) => ({ plan, score: query ? planSearchScore(plan, query) : 100 }))
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((row) => ({ ...row.plan, score: row.score }));

    const vocabulary = result.items.flatMap((p) => [p.title, p.summary ?? ""]);
    const suggestion = query ? suggestQuery(query, vocabulary) : null;

    return NextResponse.json(
      {
        query,
        count: items.length,
        suggestion,
        items,
        notice_fa: result.notice_fa,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    throw err;
  }
}
