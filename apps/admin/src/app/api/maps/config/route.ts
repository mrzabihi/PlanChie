import { NextResponse } from "next/server";
import { effectivePermissions, type AdminPermission } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";
import { bridgePost } from "@/lib/admin/bridge";

/**
 * POST /api/maps/config — apply admin map settings (per-service toggles,
 * clear cache, reset usage). Requires `admin.flag.write`. The web process is
 * the single writer via the bridge; this route only authorizes and forwards.
 */
export const dynamic = "force-dynamic";

const SERVICES = ["search", "geocoding", "routing", "region"] as const;

export async function POST(request: Request) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;

  const principal = await getCurrentAdmin();
  if (!principal) return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }

  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.flag.write" as AdminPermission)) {
    return NextResponse.json(
      { code: "FORBIDDEN", message_fa: "مجوز تغییر تنظیمات نقشه را نداری" },
      { status: 403 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const payload: {
    services?: Partial<Record<(typeof SERVICES)[number], boolean>>;
    clearCache?: boolean;
    resetUsage?: boolean;
  } = {};

  if (body.services && typeof body.services === "object") {
    const services: Partial<Record<(typeof SERVICES)[number], boolean>> = {};
    for (const s of SERVICES) {
      const v = (body.services as Record<string, unknown>)[s];
      if (typeof v === "boolean") services[s] = v;
    }
    payload.services = services;
  }
  if (body.clearCache === true) payload.clearCache = true;
  if (body.resetUsage === true) payload.resetUsage = true;

  const result = await bridgePost<{
    ok: boolean;
    services: Record<string, boolean>;
    cacheCleared: number;
  }>("/api/internal/admin/geo/config", payload);
  if (!result.ok) {
    return NextResponse.json(
      { code: "BRIDGE_ERROR", message_fa: result.message_fa },
      { status: 502 },
    );
  }
  return NextResponse.json(result.data);
}
