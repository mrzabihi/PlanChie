/**
 * SR03 — search request gate (pure, unit-tested).
 *
 * The search card must never show a stale result:
 *  - only the LAST request's response is applied (sequence numbers),
 *  - an in-flight request is aborted when a newer one starts,
 *  - no request fires while an IME composition is in progress,
 *  - pressing Enter on the query that was just submitted does not fire a
 *    second request.
 *
 * Everything here is deterministic and framework-free so the rules are
 * tested directly instead of trusted to a component.
 */

/** Debounce window for typing (ms). */
export const SEARCH_DEBOUNCE_MS = 250;

export interface SearchRequestTicket {
  /** Monotonic sequence number for this request. */
  id: number;
  /** Abort signal to hand to fetch(). */
  signal: AbortSignal;
}

/**
 * Tracks request ordering + abort + submit dedupe for one search surface.
 * One instance per mounted search card.
 */
export class SearchRequestGate {
  private seq = 0;
  private controller: AbortController | null = null;
  private lastSubmitted: string | null = null;

  /** Start a new request: aborts the previous one and returns a fresh ticket. */
  begin(): SearchRequestTicket {
    this.controller?.abort();
    this.controller = new AbortController();
    this.seq += 1;
    return { id: this.seq, signal: this.controller.signal };
  }

  /** True only for the most recently started request. */
  isLatest(id: number): boolean {
    return id === this.seq;
  }

  /** Abort any in-flight request (e.g. on clear or unmount). */
  abort(): void {
    this.controller?.abort();
    this.controller = null;
  }

  /**
   * Enter dedupe: returns true when this query should be submitted, false
   * when it is identical to the last submitted query (no duplicate request).
   */
  shouldSubmit(query: string): boolean {
    const q = query.trim();
    if (q === this.lastSubmitted) return false;
    this.lastSubmitted = q;
    return true;
  }

  /** Forget the last submitted query (e.g. after the user clears the box). */
  resetSubmit(): void {
    this.lastSubmitted = null;
  }
}

/**
 * True while an IME composition is active — the card must not fire a search
 * request mid-composition (Persian keyboard input).
 */
export function isComposing(
  nativeEvent: { isComposing?: boolean } | undefined,
  composingFlag: boolean,
): boolean {
  return composingFlag || nativeEvent?.isComposing === true;
}

/**
 * Decide whether a query change should schedule a request. Empty/whitespace
 * queries clear results instead of fetching.
 */
export function shouldFetchQuery(query: string): boolean {
  return query.trim().length > 0;
}
