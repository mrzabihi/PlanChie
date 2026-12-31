import { NextResponse } from "next/server";
import { effectivePermissions } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { bridgePost } from "@/lib/admin/bridge";
import { guardOrigin } from "@/lib/admin/origin-guard";

/**
 * POST /api/calendar/create
 *
 * Schedule a session from the admin panel (directive §5). Body:
 *   { title, startsAt, endsAt?, capacity?, world?, description?, requestKey, reason? }
 *
 * Guards (defense in depth):
 *  - authenticated admin session;
 *  - `admin.calendar.manage` permission (roles + per-admin overrides);
 *  - a unique request key (idempotent create — a retry returns the same id).
 *
 * The actual write happens in the web process via the service-token bridge, so
 * the platform stays the single source of truth.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;
  const principal = await getCurrentAdmin();
  if (!principal) {
    return NextResponse.json({ code: "UNAUTHENTICATED" }, { status: 401 });
  }
  if (principal.mustChangePassword) {
    return NextResponse.json({ code: "SETUP_REQUIRED" }, { status: 403 });
  }

  const perms = effectivePermissions(principal.roles, principal.permissionOverrides);
  if (!perms.has("admin.calendar.manage")) {
    return NextResponse.json({ code: "FORBIDDEN" }, { status: 403 });
  }

  let body: {
    title?: unknown;
    startsAt?: unknown;
    endsAt?: unknown;
    capacity?: unknown;
    world?: unknown;
    description?: unknown;
    requestKey?: unknown;
    reason?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ code: "INVALID_JSON" }, { status: 400 });
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const startsAt = typeof body.startsAt === "string" ? body.startsAt.trim() : "";
  const requestKey = typeof body.requestKey === "string" ? body.requestKey.trim() : "";
  if (!title || !startsAt || requestKey.length < 8) {
    return NextResponse.json({ code: "MISSING_FIELDS" }, { status: 422 });
  }

  const result = await bridgePost<{ ok: true; id: string; version: number; replayed: boolean }>(
    "/api/internal/admin/calendar/create",
    {
      adminId: principal.adminId,
      permissions: Array.from(perms),
      requestKey,
      reason: typeof body.reason === "string" ? body.reason : null,
      input: {
        title,
        startsAt,
        endsAt: typeof body.endsAt === "string" ? body.endsAt : null,
        capacity: typeof body.capacity === "number" ? body.capacity : null,
        world: typeof body.world === "string" ? body.world : null,
        description: typeof body.description === "string" ? body.description : null,
      },
    },
  );

  if (!result.ok) {
    const upstream = result.upstreamStatus ?? 0;
    const status =
      result.reason === "disabled"
        ? 503
        : upstream === 409
          ? 409
          : upstream >= 400 && upstream < 500
            ? 422
            : 502;
    const code =
      status === 409 ? "CONFLICT" : status === 422 ? "VALIDATION_FAILED" : "BRIDGE_ERROR";
    return NextResponse.json({ code, message_fa: result.message_fa }, { status });
  }

  return NextResponse.json(result.data);
}
