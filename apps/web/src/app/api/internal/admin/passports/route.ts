import { listPassportStampsForAdmin } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/passports — the passport stamp ledger.
 * Service-token only. Reuses the existing core admin readmodel.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const snapshot = await listPassportStampsForAdmin();
  return Response.json(snapshot);
}
