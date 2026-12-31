import { adminCreateGroup, recordAdminAction, type AdminCreateContext } from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * POST /api/internal/admin/groups/create — create a group (channel) from the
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
    const result = adminCreateGroup(
      {
        handle: typeof raw.handle === "string" ? raw.handle : "",
        name: typeof raw.name === "string" ? raw.name : "",
        description: typeof raw.description === "string" ? raw.description : null,
        visibility: typeof raw.visibility === "string" ? raw.visibility : undefined,
        joinPolicy: typeof raw.joinPolicy === "string" ? raw.joinPolicy : undefined,
      },
      requestKey,
      ctx,
    );
    if (!result.replayed) {
      await recordAdminAction({
        adminId: ctx.adminId,
        action: "group.create",
        entityType: "channel",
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
