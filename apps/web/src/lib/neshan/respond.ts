import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { NeshanFetchError } from "./fetch";

/**
 * Turn any error from the Neshan client into a consistent JSON response.
 * `ok:false` + a stable `code` + an honest Persian `message_fa` — never a
 * fabricated success, never a raw upstream stack trace.
 */
export function neshanErrorResponse(err: unknown): NextResponse {
  if (err instanceof NeshanFetchError) {
    return NextResponse.json(
      { ok: false, code: err.code, message_fa: err.message },
      { status: err.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  logger.error({ err }, "neshan route failed");
  return NextResponse.json(
    { ok: false, code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

/** Mask a key for admin display: first 4 + last 4, never the full secret. */
export function maskKey(key: string | null): string | null {
  if (!key) return null;
  if (key.length <= 8) return "••••";
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}
