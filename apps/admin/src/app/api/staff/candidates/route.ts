import { NextResponse } from "next/server";
import {
  effectivePermissions,
  filterProvisionableUsers,
  type PlatformUserRow,
} from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { bridgeGet } from "@/lib/admin/bridge";

/**
 * GET /api/staff/candidates?q=…
 *
 * Search EXISTING platform users to provision as admins. The admin panel never
 * creates a user — it only links an admin identity to a user that already
 * registered in the PlanChie app. Requires `admin.account.write`.
 *
 * Real users live in the web process (3000), so this reads them through the
 * bridge (`/api/internal/admin/users`) — the single source of truth — then
 * filters in-process. When the bridge is not configured it returns an honest
 * empty result with a reason, never fabricated rows.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const principal = await getCurrentAdmin();
  if (!principal) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.account.write")) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  const q = new URL(request.url).searchParams.get("q") ?? "";

  const result = await bridgeGet<{ rows: PlatformUserRow[] }>("/api/internal/admin/users");
  if (!result.ok) {
    return NextResponse.json(
      {
        asOf: new Date().toISOString(),
        rows: [],
        bridge: result.reason,
        message_fa: result.message_fa,
      },
      { status: result.reason === "disabled" ? 503 : 502 },
    );
  }

  const rows = filterProvisionableUsers(result.data.rows ?? [], q);
  return NextResponse.json({ asOf: new Date().toISOString(), rows });
}
