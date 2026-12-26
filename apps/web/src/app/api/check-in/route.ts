import { NextResponse } from "next/server";
import { admitByCredential, rateLimitCheck } from "@planchie/core";
import { Errors } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { clientIp } from "@/lib/http/client-ip";

/**
 * POST /api/check-in — the door scanner.
 *
 * Server-side role gate: only a host/curator/admin may scan. The credential is
 * verified (HMAC) then checked against the DB for status/expiry/occurrence, and
 * the check-in write is de-duplicated so two simultaneous scans admit once.
 *
 * The response is a friendly verdict — never a stack trace or internal id.
 *
 * Rate-limited per scanner + IP (P0-3): a scanner can be hammered, so the
 * limit is checked before the credential is verified and a blocked caller gets
 * a visible Retry-After.
 */
const SCANNER_ROLES = new Set(["host", "curator", "admin"]);
const SCAN_LIMIT = 120;
const SCAN_WINDOW_MS = 60 * 1000;

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای اسکن بلیت باید وارد شوی." },
      { status: 401 },
    );
  }
  if (!SCANNER_ROLES.has(user.role)) {
    return NextResponse.json(
      { code: "FORBIDDEN", message_fa: "اجازهٔ اسکن بلیت را نداری." },
      { status: 403 },
    );
  }

  const rate = rateLimitCheck(
    `checkin:scan:${user.userId}:${clientIp(req)}`,
    SCAN_LIMIT,
    SCAN_WINDOW_MS,
  );
  if (!rate.allowed) {
    return appErrorResponse(Errors.rateLimited(rate.retryAfterSeconds));
  }

  let body: { credential?: unknown; occurrenceId?: unknown };
  try {
    body = (await req.json()) as { credential?: unknown; occurrenceId?: unknown };
  } catch {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "درخواست نامعتبر است." },
      { status: 422 },
    );
  }

  if (typeof body.credential !== "string" || !body.credential) {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "کد بلیت لازم است." },
      { status: 422 },
    );
  }

  const result = await admitByCredential({
    credential: body.credential,
    scannerUserId: user.userId,
    scannerRole: user.role,
    occurrenceId: typeof body.occurrenceId === "string" ? body.occurrenceId : null,
  });

  switch (result.kind) {
    case "admitted":
      return NextResponse.json({
        ok: true,
        kind: "admitted",
        message_fa: `ورود تأیید شد — ${result.planTitle}`,
        checkedInAt: result.checkedInAt,
      });
    case "already_checked_in":
      return NextResponse.json(
        {
          ok: false,
          kind: "already_checked_in",
          message_fa: "این بلیت قبلاً استفاده شده است.",
          checkedInAt: result.checkedInAt,
        },
        { status: 409 },
      );
    case "voided":
      return NextResponse.json(
        { ok: false, kind: "voided", message_fa: "این بلیت لغو شده است." },
        { status: 409 },
      );
    case "expired":
      return NextResponse.json(
        { ok: false, kind: "expired", message_fa: "این بلیت منقضی شده است." },
        { status: 409 },
      );
    case "wrong_occurrence":
      return NextResponse.json(
        { ok: false, kind: "wrong_occurrence", message_fa: "این بلیت برای این نوبت نیست." },
        { status: 409 },
      );
    case "forbidden":
      return NextResponse.json(
        { ok: false, kind: "forbidden", message_fa: "این بلیت برای پلن تو نیست." },
        { status: 403 },
      );
    case "not_found":
      return NextResponse.json(
        { ok: false, kind: "not_found", message_fa: "بلیتی با این کد پیدا نشد." },
        { status: 404 },
      );
    case "bad_credential":
    default:
      return NextResponse.json(
        { ok: false, kind: "bad_credential", message_fa: "کد بلیت معتبر نیست." },
        { status: 400 },
      );
  }
}
