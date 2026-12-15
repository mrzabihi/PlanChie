/**
 * Client-safe types for the vintage passport book. These mirror the core
 * `PassportPage` / `IssuedStamp` shapes but are importable from client
 * components without dragging the server core barrel (node:crypto, postgres).
 */

export interface BookStamp {
  stampId: string;
  /** Jalali date string, e.g. «۱۵ آذر ۱۴۰۵». */
  date: string;
  /** 6-digit serial, e.g. "000184". */
  serial: string;
  /** City label, or null when unknown (the city line is omitted). */
  city: string | null;
  /** The plan/experience this stamp is tied to, when applicable. */
  planId: string | null;
  /** ISO issuance instant. */
  issuedAt: string;
}

export interface BookPage {
  pageNo: number;
  stamps: BookStamp[];
}

/** The full serializable book passed from the server page to the client. */
export interface PassportBookData {
  pages: BookPage[];
  /** Total issued stamps. */
  total: number;
  /** Ids issued in the most recent sync (for the landing animation). */
  newlyIssued: string[];
}
