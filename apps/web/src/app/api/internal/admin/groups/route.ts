import { devListChannels, isDevNoDbMode } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/groups — the group (channel) directory.
 * Service-token only. Non-deleted groups, newest first.
 */
export const dynamic = "force-dynamic";

export interface AdminGroupRow {
  id: string;
  name: string;
  handle: string;
  ownerId: string;
  visibility: string;
  joinPolicy: string;
  createdAt: number;
}

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  if (!isDevNoDbMode()) {
    return Response.json({ asOf: new Date().toISOString(), devMode: false, rows: [] });
  }

  const rows: AdminGroupRow[] = devListChannels()
    .filter((c) => c.deletedAt === null)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((c) => ({
      id: c.id,
      name: c.name,
      handle: c.handle,
      ownerId: c.ownerId,
      visibility: c.visibility,
      joinPolicy: c.joinPolicy,
      createdAt: c.createdAt,
    }));

  return Response.json({ asOf: new Date().toISOString(), devMode: true, rows });
}
