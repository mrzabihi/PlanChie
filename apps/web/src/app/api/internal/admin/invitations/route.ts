import { listInvitesForAdmin, listGrantsForAdmin } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/invitations — the invite + grant ledger.
 * Service-token only. Reuses the existing core admin readmodel (no duplicate
 * logic); tokens are hashes only, never raw values.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const invites = listInvitesForAdmin();
  const grants = listGrantsForAdmin();
  return Response.json({ invites, grants });
}
