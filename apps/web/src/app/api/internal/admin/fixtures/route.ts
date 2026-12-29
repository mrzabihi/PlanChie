import {
  applyFixtureImport,
  previewFixtureImport,
  recordAdminAction,
} from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * /api/internal/admin/fixtures — fixture import pipeline (directive §4).
 *
 * GET  → dry-run preview (classify every fixture, write nothing)
 * POST → apply the import (idempotent; only `new` rows are written)
 *
 * Service-token only. The admin panel authorizes the caller and forwards the
 * acting admin's id; this endpoint is the single writer. Every apply records an
 * append-only audit row with the outcome counts.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const report = previewFixtureImport(Date.now());
  return Response.json({ report });
}

export async function POST(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ code: "INVALID_JSON", message_fa: "بدنهٔ درخواست معتبر نیست" }, { status: 400 });
  }

  const adminId = typeof body.adminId === "string" ? body.adminId : "admin";
  const includeGroups = body.includeGroups !== false;
  const report = applyFixtureImport(Date.now(), { includeGroups });

  await recordAdminAction({
    adminId,
    action: "fixture.import.apply",
    entityType: "fixture",
    entityId: null,
    after: { counts: report.counts, includeGroups },
    reason: typeof body.reason === "string" ? body.reason : null,
  });

  return Response.json({ report });
}
