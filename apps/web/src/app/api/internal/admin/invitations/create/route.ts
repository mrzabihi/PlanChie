import { adminCreateInvite, recordAdminAction, type AdminCreateContext } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * POST /api/internal/admin/invitations/create — create an invitation from the
 * admin panel (directive §5).
 *
 * Service-token only. The admin app performs the permission check and forwards
 * the acting admin's id + permission set; this endpoint is the single writer so
 * the web process stays the source of truth. Every mutation records an
 * append-only audit row (actor, version, time, reason).
 */
export const dynamic = "force-dynamic";

function ctxFrom(body: Record<string, unknown>): AdminCreateContext {
  const perms = Array.isArray(body.permissions)
    ? body.permissions.filter((p): p is string => typeof p === "string")
    : [];
  return {
    adminId: typeof body.adminId === "string" ? body.adminId : "admin",
    permissions: new Set(perms),
  };
}

function errorResponse(err: unknown): Response {
  const e = err as { code?: string; httpStatus?: number; message_fa?: string; message?: string };
  const status = typeof e.httpStatus === "number" ? e.httpStatus : 500;
  return Response.json(
    { code: e.code ?? "INTERNAL", message_fa: e.message_fa ?? e.message ?? "خطای سرور" },
    { status },
  );
}

function numOrNull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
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

  const ctx = ctxFrom(body);
  const requestKey = typeof body.requestKey === "string" ? body.requestKey : "";
  const reason = typeof body.reason === "string" ? body.reason : null;
  const raw = (body.input ?? {}) as Record<string, unknown>;

  try {
    const result = await adminCreateInvite(
      {
        planId: typeof raw.planId === "string" ? raw.planId : "",
        title: typeof raw.title === "string" ? raw.title : "",
        teaser: typeof raw.teaser === "string" ? raw.teaser : null,
        password: typeof raw.password === "string" ? raw.password : null,
        coverUrl: typeof raw.coverUrl === "string" ? raw.coverUrl : null,
        startAt: numOrNull(raw.startAt),
        endAt: numOrNull(raw.endAt),
        locationSummary: typeof raw.locationSummary === "string" ? raw.locationSummary : null,
        expiresAt: numOrNull(raw.expiresAt),
        maxUses: numOrNull(raw.maxUses),
      },
      requestKey,
      ctx,
    );
    if (!result.replayed) {
      await recordAdminAction({
        adminId: ctx.adminId,
        action: "invite.create",
        entityType: "invite",
        entityId: result.id,
        after: { version: result.version },
        reason,
      });
    }
    return Response.json({ ok: true, ...result });
  } catch (err) {
    return errorResponse(err);
  }
}
