import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/operations — live operations signals.
 *
 * The operations readmodel (`computeOperationsSnapshot`) needs occurrences,
 * orders, tickets and join requests. In dev/no-DB mode there is no store for
 * those entities yet, so this returns an HONEST empty state with a reason —
 * never fabricated counts. When the CIMO stores land, this route feeds the
 * real entities into the existing readmodel (no contract change).
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  return Response.json({
    asOf: new Date().toISOString(),
    available: false,
    reason_fa:
      "دادهٔ زندهٔ عملیات (رخدادها، سفارش‌ها، بلیت‌ها) در حالت توسعهٔ بدون پایگاه‌داده ثبت نمی‌شود. با فعال‌شدن پایگاه‌داده، این بخش از readmodel واقعی پر می‌شود.",
    signals: [],
  });
}
