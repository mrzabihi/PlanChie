import { devListUsers, isDevNoDbMode } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/users — the user directory for the admin panel.
 *
 * Service-token only. Returns identity-safe rows: no phone hash, no email
 * plaintext beyond what an admin needs to identify an account. The raw
 * identifier hash is never returned — only a short, non-reversible label.
 */
export const dynamic = "force-dynamic";

export interface AdminUserRow {
  id: string;
  role: "user" | "curator" | "admin";
  status: "active" | "suspended" | "deleted";
  displayName: string | null;
  handle: string | null;
  hasPhone: boolean;
  hasEmail: boolean;
  reviewWorlds: string[] | null;
  createdAt: number;
}

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  if (!isDevNoDbMode()) {
    return Response.json({ asOf: new Date().toISOString(), devMode: false, rows: [] });
  }

  const rows: AdminUserRow[] = devListUsers()
    .map((u) => ({
      id: u.id,
      role: u.role,
      status: u.status,
      displayName: u.displayName,
      handle: u.handle ?? null,
      hasPhone: Boolean(u.phoneHash),
      hasEmail: Boolean(u.email),
      reviewWorlds: u.reviewWorlds,
      createdAt: u.createdAt,
    }))
    .sort((a, b) => b.createdAt - a.createdAt);

  return Response.json({ asOf: new Date().toISOString(), devMode: true, rows });
}
