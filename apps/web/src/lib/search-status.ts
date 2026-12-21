/**
 * SR08 — search status rules (pure, unit-tested).
 *
 * The search card must tell three situations apart:
 *  - empty: the service answered and there is genuinely no result,
 *  - error: the service is slow/down or answered with a failure,
 *  - rate_limited: the service answered 429 (too many requests).
 *
 * A retry re-issues the SAME query and scope — the input text and the active
 * filter are never cleared by a failure or a retry.
 */

export type SearchStatus = "idle" | "loading" | "ready" | "error" | "rate_limited";

export type SearchOutcome = "ok" | "rate_limited" | "error";

/** Map an HTTP status to a search outcome. 429 is its own state. */
export function classifySearchResponse(status: number): SearchOutcome {
  if (status === 429) return "rate_limited";
  if (status >= 200 && status < 300) return "ok";
  return "error";
}

/**
 * SE05 — parse a `Retry-After` header (delta-seconds) into a positive number
 * of seconds. Returns 0 when absent or unparseable so the UI can fall back to
 * the generic message.
 */
export function parseRetryAfter(header: string | null): number {
  if (!header) return 0;
  const seconds = Number(header.trim());
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.ceil(seconds);
}

/** A fetch rejection is either an abort (ignore) or a real failure. */
export function classifySearchError(err: unknown): "aborted" | "error" {
  if (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    (err as { name?: unknown }).name === "AbortError"
  ) {
    return "aborted";
  }
  return "error";
}

/** True when the popup should show a failure state instead of "no results". */
export function isFailureState(status: SearchStatus): boolean {
  return status === "error" || status === "rate_limited";
}

/** True only when the service answered successfully with zero results. */
export function isEmptyState(status: SearchStatus, resultCount: number): boolean {
  return status === "ready" && resultCount === 0;
}

/**
 * The retry request is byte-for-byte the same query + scope as the failed one:
 * a failure never clears the input text or the active filter.
 */
export function buildRetryParams(query: string, scope: string): URLSearchParams {
  const params = new URLSearchParams({ q: query.trim() });
  if (scope !== "all") params.set("scope", scope);
  return params;
}
