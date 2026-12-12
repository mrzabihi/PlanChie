import { isDevNoDbMode, devListRatings } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * GET /api/internal/admin/reputation — ratings split by the THREE independent
 * identities (experience / organizer / group). They are never combined into a
 * single generic rating (mandate §reputation). Service-token only.
 */
export const dynamic = "force-dynamic";

export interface AdminRatingRow {
  identity: "experience" | "organizer" | "group";
  targetId: string;
  overall: number;
  status: string;
  createdAt: string;
}

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  if (!isDevNoDbMode()) {
    return Response.json({ asOf: new Date().toISOString(), devMode: false, rows: [] });
  }

  const rows: AdminRatingRow[] = devListRatings().map((r) => {
    const targetId =
      r.identity === "experience"
        ? r.planId
        : r.identity === "organizer"
          ? r.organizerId
          : r.channelId;
    return {
      identity: r.identity,
      targetId,
      overall: r.overall,
      status: r.status,
      createdAt: r.createdAt,
    };
  });

  return Response.json({ asOf: new Date().toISOString(), devMode: true, rows });
}
