/**
 * In-memory store for ISSUED vintage stamps + their page assignment, for LOCAL
 * DEVELOPMENT when no database is available.
 *
 * Mirrors the other dev stores: active only when `isDevNoDbMode()`. The DB path
 * (production) uses `passport_issued_stamp` + `passport_page` tables whose
 * unique indexes are the authoritative de-dup backstop. This store reproduces
 * the same invariants (one stamp per (user, stampId), ≤ 10 per page, contiguous
 * pages) so the page rule and idempotency are testable locally.
 */
import { isDevNoDbMode } from "../dev-mode";
import { issuanceKey, nextPageFor, type IssuedStamp, type PassportPage } from "./issuance";

interface IssuedDevStore {
  stamps: Map<string, IssuedStamp>; // key = issuanceKey(userId, stampId)
  /** Monotonic serial counter (per process). */
  serialCounter: number;
}

const globalForIssued = globalThis as unknown as {
  __planchieIssuedStampStore?: IssuedDevStore;
};

function store(): IssuedDevStore {
  if (!globalForIssued.__planchieIssuedStampStore) {
    globalForIssued.__planchieIssuedStampStore = { stamps: new Map(), serialCounter: 0 };
  }
  return globalForIssued.__planchieIssuedStampStore;
}

export function isIssuedStampDevMode(): boolean {
  return isDevNoDbMode();
}

/** Owner-scoped read of issued stamps, oldest first. */
export function devListIssuedStamps(userId: string): IssuedStamp[] {
  return [...store().stamps.values()]
    .filter((s) => s.userId === userId)
    .sort((a, b) => Date.parse(a.issuedAt) - Date.parse(b.issuedAt));
}

/** All issued stamps (admin aggregation only). */
export function devListAllIssuedStamps(): IssuedStamp[] {
  return [...store().stamps.values()];
}

/** The next serial number (6-digit, zero-padded by the caller). */
export function devNextSerial(): number {
  const s = store();
  s.serialCounter += 1;
  return s.serialCounter;
}

/**
 * Idempotently issue a stamp. Returns `{ stamp, created }`:
 *  - If the (user, stampId) already exists, returns the existing row with
 *    `created: false` — no duplicate, no new page.
 *  - Otherwise assigns the next page (≤ 10 per page, new page when full) and
 *    the next serial, then stores it.
 *
 * The page decision uses the user's current pages, so a concurrent caller in
 * the same process sees the same store; the DB path uses a transaction + row
 * lock for the same guarantee.
 */
export function devIssueStamp(input: {
  userId: string;
  stampId: string;
  issuedAt: string;
  source: string;
  planId: string | null;
  city: string | null;
}): { stamp: IssuedStamp; created: boolean } {
  const s = store();
  const key = issuanceKey(input.userId, input.stampId);
  const existing = s.stamps.get(key);
  if (existing) return { stamp: existing, created: false };

  const pages = pagesForUser(input.userId);
  const { pageNo } = nextPageFor(pages);
  const serial = String(devNextSerial()).padStart(6, "0");

  const stamp: IssuedStamp = {
    id: `dev-${key}`,
    userId: input.userId,
    stampId: input.stampId,
    issuedAt: input.issuedAt,
    source: input.source,
    planId: input.planId,
    city: input.city,
    serial,
    pageNo,
  };
  s.stamps.set(key, stamp);
  return { stamp, created: true };
}

/** Build the user's pages from their issued stamps. */
export function pagesForUser(userId: string): PassportPage[] {
  const byPage = new Map<number, string[]>();
  for (const s of devListIssuedStamps(userId)) {
    const list = byPage.get(s.pageNo) ?? [];
    list.push(s.stampId);
    byPage.set(s.pageNo, list);
  }
  return [...byPage.keys()]
    .sort((a, b) => a - b)
    .map((pageNo) => ({ pageNo, stampIds: byPage.get(pageNo)! }));
}

/** Test/dev only: reset the store between cases. */
export function devResetIssuedStampStore(): void {
  const s = store();
  s.stamps.clear();
  s.serialCounter = 0;
}
