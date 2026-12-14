/**
 * Passport stamp issuance — the pure page-assignment rule.
 *
 * Owner directive 2026-12-14:
 *  - Each page holds AT MOST 10 stamps; order is by issuance time (stable).
 *  - When a new stamp is issued, look at the last page: if it has < 10 stamps,
 *    place it there; if it is full, create the NEXT page atomically and place
 *    the 11th stamp there. Never place an 11th stamp on a full page.
 *  - Issuance is idempotent: a retried webhook/request must not issue a
 *    duplicate stamp, and must not create a duplicate empty page.
 *
 * This module is pure: it decides WHERE a stamp goes given the current pages.
 * The store (dev-store / DB) performs the actual write inside a transaction.
 */

import { STAMPS_PER_PAGE } from "./stamp-catalog";

/** A page of the passport book. */
export interface PassportPage {
  /** 1-based page number. */
  pageNo: number;
  /** Issued stamp ids on this page, in issuance order. */
  stampIds: string[];
}

/** One issued stamp record (the durable fact). */
export interface IssuedStamp {
  /** Stable id of the issuance row. */
  id: string;
  userId: string;
  /** The catalog stamp id (PC-001 … PC-030). */
  stampId: string;
  /** ISO instant of issuance. */
  issuedAt: string;
  /** The real event/source that triggered issuance (e.g. "check_in:<id>"). */
  source: string;
  /** The plan/experience this stamp is tied to, when applicable. */
  planId: string | null;
  /** Allowed location label (city), when known. */
  city: string | null;
  /** Unique serial in the form `000184`. */
  serial: string;
  /** The page this stamp lives on (1-based). */
  pageNo: number;
}

/**
 * Decide which page a new stamp belongs on, given the existing pages.
 *
 * Returns `{ pageNo, createPage }`:
 *  - `pageNo` is the page the stamp must be placed on.
 *  - `createPage` is true when that page does not exist yet and must be
 *    created atomically as part of the same write.
 *
 * A full last page (10 stamps) forces a new page. An empty book starts at
 * page 1.
 */
export function nextPageFor(pages: PassportPage[]): { pageNo: number; createPage: boolean } {
  if (pages.length === 0) return { pageNo: 1, createPage: true };

  const last = pages[pages.length - 1]!;
  if (last.stampIds.length < STAMPS_PER_PAGE) {
    return { pageNo: last.pageNo, createPage: false };
  }
  return { pageNo: last.pageNo + 1, createPage: true };
}

/**
 * Format a serial number as `000184` (6 digits, zero-padded). Serials are
 * assigned server-side at issuance from a monotonic counter — never fixed in a
 * file or the client.
 */
export function formatSerial(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "000000";
  return String(Math.floor(n)).padStart(6, "0");
}

/**
 * The idempotency key for an issuance. A stamp is issued at most once per
 * (user, stampId) — the catalog is a fixed set, so a user earns each stamp at
 * most once. This is the key the store's unique index enforces.
 */
export function issuanceKey(userId: string, stampId: string): string {
  return `${userId}::${stampId}`;
}

/**
 * Group issued stamps into pages by their recorded `pageNo`, preserving
 * issuance order within each page. Used to render the book from durable rows.
 */
export function groupIntoPages(stamps: IssuedStamp[]): PassportPage[] {
  const byPage = new Map<number, IssuedStamp[]>();
  for (const s of stamps) {
    const list = byPage.get(s.pageNo) ?? [];
    list.push(s);
    byPage.set(s.pageNo, list);
  }
  const pageNos = [...byPage.keys()].sort((a, b) => a - b);
  return pageNos.map((pageNo) => ({
    pageNo,
    stampIds: (byPage.get(pageNo) ?? [])
      .sort((a, b) => Date.parse(a.issuedAt) - Date.parse(b.issuedAt))
      .map((s) => s.stampId),
  }));
}

/**
 * Validate the page invariant over a full set of issued stamps: no page holds
 * more than 10, page numbers are contiguous from 1, and no stamp id repeats.
 * Returns a list of violations (empty = valid). Used by tests and the sync
 * usecase as a post-condition guard.
 */
export function validatePages(stamps: IssuedStamp[]): string[] {
  const problems: string[] = [];
  const seenStamp = new Set<string>();
  const byPage = new Map<number, number>();

  for (const s of stamps) {
    if (seenStamp.has(s.stampId)) problems.push(`duplicate stamp ${s.stampId}`);
    seenStamp.add(s.stampId);
    byPage.set(s.pageNo, (byPage.get(s.pageNo) ?? 0) + 1);
  }

  const pageNos = [...byPage.keys()].sort((a, b) => a - b);
  for (let i = 0; i < pageNos.length; i++) {
    const expected = i + 1;
    if (pageNos[i] !== expected) {
      problems.push(`page numbering gap: expected ${expected}, got ${pageNos[i]}`);
    }
    const count = byPage.get(pageNos[i]!)!;
    if (count > STAMPS_PER_PAGE) {
      problems.push(`page ${pageNos[i]} has ${count} stamps (> ${STAMPS_PER_PAGE})`);
    }
  }
  return problems;
}
