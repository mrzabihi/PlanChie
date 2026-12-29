import {
  adminArchivePlan,
  adminCreatePlan,
  adminDeletePlan,
  adminDuplicatePlan,
  adminGetPlan,
  adminListDeletedPlans,
  adminPlanImpact,
  adminPurgePlan,
  adminRestorePlan,
  adminUpdatePlan,
  recordAdminAction,
  type AdminPlanContext,
  type AdminPlanInput,
} from "@planchie/core/admin-bridge";
import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";

/**
 * POST /api/internal/admin/plans/commands — admin plan write commands
 * (directive §5/§6).
 *
 * Service-token only. The admin app performs the permission check and forwards
 * the acting admin's id + permission set; this endpoint is the single writer so
 * the web process stays the source of truth. Every mutation records an
 * append-only audit row (actor, version, time, reason).
 *
 * Actions:
 *   create | update | duplicate | archive | delete | restore | purge | impact
 *   trash  (GET-like listing of soft-deleted plans)
 */
export const dynamic = "force-dynamic";

function ctxFrom(body: Record<string, unknown>): AdminPlanContext {
  const perms = Array.isArray(body.permissions)
    ? body.permissions.filter((p): p is string => typeof p === "string")
    : [];
  return {
    adminId: typeof body.adminId === "string" ? body.adminId : "admin",
    permissions: new Set(perms),
  };
}

function inputFrom(body: Record<string, unknown>): AdminPlanInput {
  const raw = (body.input ?? {}) as Record<string, unknown>;
  return {
    title: typeof raw.title === "string" ? raw.title : "",
    description: typeof raw.description === "string" ? raw.description : null,
    world: typeof raw.world === "string" ? raw.world : null,
    deliveryMode: raw.deliveryMode as AdminPlanInput["deliveryMode"],
    visibility: raw.visibility as AdminPlanInput["visibility"],
    priceModel: raw.priceModel as AdminPlanInput["priceModel"],
    joinPolicy: raw.joinPolicy as AdminPlanInput["joinPolicy"],
    hostModel: raw.hostModel as AdminPlanInput["hostModel"],
    timing: raw.timing as AdminPlanInput["timing"],
    scope: raw.scope as AdminPlanInput["scope"],
    capacity: typeof raw.capacity === "number" ? raw.capacity : raw.capacity === null ? null : undefined,
    startsAt: typeof raw.startsAt === "string" ? raw.startsAt : raw.startsAt === null ? null : undefined,
    endsAt: typeof raw.endsAt === "string" ? raw.endsAt : raw.endsAt === null ? null : undefined,
    location: (raw.location ?? undefined) as AdminPlanInput["location"],
    amount: typeof raw.amount === "number" ? raw.amount : raw.amount === null ? null : undefined,
    artChoice: (raw.artChoice ?? undefined) as AdminPlanInput["artChoice"],
    hostId: typeof raw.hostId === "string" ? raw.hostId : undefined,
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

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const url = new URL(req.url);
  const view = url.searchParams.get("view") ?? "trash";
  if (view === "trash") {
    return Response.json({ rows: adminListDeletedPlans() });
  }
  return Response.json({ code: "UNKNOWN_VIEW", message_fa: "نمای نامعتبر" }, { status: 422 });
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

  const action = typeof body.action === "string" ? body.action : "";
  const ctx = ctxFrom(body);
  const id = typeof body.id === "string" ? body.id : "";
  const reason = typeof body.reason === "string" ? body.reason : null;

  try {
    if (action === "create") {
      const requestKey = typeof body.requestKey === "string" ? body.requestKey : "";
      const result = adminCreatePlan(inputFrom(body), requestKey, ctx);
      if (!result.replayed) {
        await recordAdminAction({
          adminId: ctx.adminId,
          action: "plan.create",
          entityType: "plan",
          entityId: result.id,
          after: { version: result.version },
          reason,
        });
      }
      return Response.json({ ok: true, ...result });
    }
    if (action === "update") {
      const expectedVersion = typeof body.expectedVersion === "number" ? body.expectedVersion : -1;
      const result = adminUpdatePlan(id, inputFrom(body), expectedVersion, ctx);
      await recordAdminAction({
        adminId: ctx.adminId,
        action: "plan.update",
        entityType: "plan",
        entityId: id,
        before: { version: expectedVersion },
        after: { version: result.version },
        reason,
      });
      return Response.json({ ok: true, ...result });
    }
    if (action === "duplicate") {
      const result = adminDuplicatePlan(id, ctx);
      await recordAdminAction({
        adminId: ctx.adminId,
        action: "plan.duplicate",
        entityType: "plan",
        entityId: result.id,
        after: { sourceId: id, version: result.version },
        reason,
      });
      return Response.json({ ok: true, ...result });
    }
    if (action === "archive") {
      const result = adminArchivePlan(id, ctx);
      await recordAdminAction({
        adminId: ctx.adminId,
        action: "plan.archive",
        entityType: "plan",
        entityId: id,
        after: { status: "archived", version: result.version },
        reason,
      });
      return Response.json({ ok: true, ...result });
    }
    if (action === "delete") {
      const result = adminDeletePlan(id, ctx);
      await recordAdminAction({
        adminId: ctx.adminId,
        action: "plan.delete",
        entityType: "plan",
        entityId: id,
        after: { deleted: true, version: result.version },
        reason,
      });
      return Response.json({ ok: true, ...result });
    }
    if (action === "restore") {
      const result = adminRestorePlan(id, ctx);
      await recordAdminAction({
        adminId: ctx.adminId,
        action: "plan.restore",
        entityType: "plan",
        entityId: id,
        after: { status: "draft", version: result.version },
        reason,
      });
      return Response.json({ ok: true, ...result });
    }
    if (action === "purge") {
      const confirmTitle = typeof body.confirmTitle === "string" ? body.confirmTitle : "";
      const result = adminPurgePlan(id, confirmTitle, ctx);
      await recordAdminAction({
        adminId: ctx.adminId,
        action: "plan.purge",
        entityType: "plan",
        entityId: id,
        after: { purged: true },
        reason,
      });
      return Response.json({ ok: true, ...result });
    }
    if (action === "impact") {
      return Response.json({ ok: true, impact: adminPlanImpact(id) });
    }
    if (action === "detail") {
      return Response.json({ ok: true, plan: adminGetPlan(id, ctx) });
    }
    return Response.json({ code: "UNKNOWN_ACTION", message_fa: "اقدام نامعتبر" }, { status: 422 });
  } catch (err) {
    return errorResponse(err);
  }
}
