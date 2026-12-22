import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { processPendingDeliveries, runDueReminders } from "@planchie/core";
import { logger } from "@/lib/logger";

/**
 * POST /api/internal/cron/notifications — drain pending notification deliveries
 * (ST03).
 *
 * Guarded by the `CRON_SECRET` bearer token (server env only, never bundled).
 * When the secret is unset the route is disabled (503) rather than open. The
 * worker is idempotent: a row is only processed while `pending`, so a retried
 * cron tick never double-sends.
 *
 * Responses are `no-store`.
 */

const NO_STORE = { "Cache-Control": "no-store" };

function isCronAuthorized(req: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected || expected.length < 16) return false;
  const header = req.headers.get("authorization") ?? "";
  const prefix = "Bearer ";
  if (!header.startsWith(prefix)) return false;
  const provided = header.slice(prefix.length);
  if (provided.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 16) {
    return NextResponse.json(
      { code: "CRON_DISABLED", message_fa: "زمان‌بند اعلان‌ها پیکربندی نشده است" },
      { status: 503, headers: NO_STORE },
    );
  }
  if (!isCronAuthorized(req)) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message_fa: "توکن زمان‌بند معتبر نیست" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    // One tick: queue due reminders (idempotent on dedupeKey), then drain
    // pending external deliveries.
    const reminders = await runDueReminders();
    const deliveries = await processPendingDeliveries();
    return NextResponse.json({ reminders, deliveries }, { headers: NO_STORE });
  } catch (err) {
    logger.error({ err }, "notification delivery worker failed");
    return NextResponse.json(
      { code: "INTERNAL", message_fa: "خطای غیرمنتظره" },
      { status: 500, headers: NO_STORE },
    );
  }
}
