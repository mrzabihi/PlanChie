/**
 * Build the serializable passport book for the client from the owner's issued
 * stamps. Server-only: reads the durable issuance rows and formats each stamp's
 * Jalali date. The client renders the SVG template with the real date/serial
 * via `/api/passport/stamps/:id/svg`.
 */
import { getPassportBook, syncPassportStamps } from "@planchie/core/passport";
import { formatStampDate } from "./render-stamp";
import type { BookPage, BookStamp, PassportBookData } from "./book-types";

/** Build the book data for a user, running a sync first (idempotent). */
export async function buildPassportBookData(userId: string): Promise<PassportBookData> {
  const { issued, book } = await syncPassportStamps(userId);

  const pages: BookPage[] = book.pages.map((page) => ({
    pageNo: page.pageNo,
    stamps: page.stampIds
      .map((stampId) => book.stamps.find((s) => s.stampId === stampId))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map(
        (s): BookStamp => ({
          stampId: s.stampId,
          date: formatStampDate(s.issuedAt),
          serial: s.serial,
          city: s.city,
          planId: s.planId,
          issuedAt: s.issuedAt,
        }),
      ),
  }));

  return {
    pages,
    total: book.stamps.length,
    newlyIssued: issued.map((s) => s.stampId),
  };
}

/** Read the book WITHOUT issuing (for read-only surfaces). */
export function readPassportBookData(userId: string): PassportBookData {
  const book = getPassportBook(userId);
  const pages: BookPage[] = book.pages.map((page) => ({
    pageNo: page.pageNo,
    stamps: page.stampIds
      .map((stampId) => book.stamps.find((s) => s.stampId === stampId))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map(
        (s): BookStamp => ({
          stampId: s.stampId,
          date: formatStampDate(s.issuedAt),
          serial: s.serial,
          city: s.city,
          planId: s.planId,
          issuedAt: s.issuedAt,
        }),
      ),
  }));
  return { pages, total: book.stamps.length, newlyIssued: [] };
}
