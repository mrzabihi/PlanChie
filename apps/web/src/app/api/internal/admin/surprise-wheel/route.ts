import {
  bridgeDisabledResponse,
  isInternalAdminAuthorized,
  isInternalAdminBridgeEnabled,
  unauthorizedResponse,
} from "@/lib/admin-bridge/auth";
import {
  getWheelPolicy,
  getWheelReport,
  listAudit,
  listCampaigns,
  listPolicyVersions,
  listPriorities,
  previewWheelPolicy,
  rollbackWheelPolicy,
  simulateWheel,
  updateWheelPolicy,
  upsertCampaign,
  upsertPriority,
  pausePriority,
  resetPriority,
  wheelPickerOptions,
  type AdminActor,
  type UpsertCampaignInput,
  type UpsertPriorityInput,
  type UpdatePolicyInput,
  type WheelSimulationInput,
} from "@planchie/core/discovery/surprise-wheel";
import { AppError } from "@planchie/shared";

/**
 * /api/internal/admin/surprise-wheel — service-token bridge for the admin
 * «مدیریت گردونهٔ غافلگیرم کن» panel.
 *
 * GET  ?view=all|policy|priorities|campaigns|report|audit|simulate
 * POST { action: "policy" | "priority" | "priority.pause" | "priority.reset" |
 *        "campaign" | "simulate", ... }
 *
 * The admin panel is a separate process; it reads/writes the real wheel state
 * through this bridge (never a second store). The actor's role and write
 * permission are asserted by the admin panel before calling; the bridge also
 * requires the service token.
 */
export const dynamic = "force-dynamic";

function actorFrom(body: Record<string, unknown>): AdminActor {
  const a = (body.__actor ?? {}) as Record<string, unknown>;
  return {
    adminId: typeof a.adminId === "string" ? a.adminId : "unknown",
    role: typeof a.role === "string" ? a.role : "unknown",
    canWrite: a.canWrite === true,
  };
}

export async function GET(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  const url = new URL(req.url);
  const view = url.searchParams.get("view") ?? "all";
  const now = Date.now();

  if (view === "policy") return Response.json({ policy: getWheelPolicy() });
  if (view === "priorities") return Response.json({ priorities: listPriorities() });
  if (view === "campaigns") return Response.json({ campaigns: listCampaigns() });
  if (view === "report") return Response.json({ report: getWheelReport() });
  if (view === "audit") return Response.json({ audit: listAudit() });
  if (view === "versions") return Response.json({ versions: listPolicyVersions() });
  if (view === "picker") return Response.json({ options: wheelPickerOptions(now) });

  return Response.json({
    policy: getWheelPolicy(),
    priorities: listPriorities(),
    campaigns: listCampaigns(),
    report: getWheelReport(),
    audit: listAudit(),
    versions: listPolicyVersions(),
    picker: wheelPickerOptions(now),
    now,
  });
}

export async function POST(req: Request) {
  if (!isInternalAdminBridgeEnabled()) return bridgeDisabledResponse();
  if (!isInternalAdminAuthorized(req)) return unauthorizedResponse();

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json(
      { code: "INVALID_JSON", message_fa: "درخواست نامعتبر است" },
      { status: 400 },
    );
  }

  const action = typeof body.action === "string" ? body.action : "";
  const actor = actorFrom(body);
  const now = Date.now();

  try {
    if (action === "policy") {
      const policy = updateWheelPolicy(actor, (body.input ?? {}) as UpdatePolicyInput);
      return Response.json({ policy });
    }
    if (action === "policy.preview") {
      const preview = previewWheelPolicy((body.input ?? {}) as UpdatePolicyInput);
      return Response.json({ preview });
    }
    if (action === "policy.rollback") {
      const toVersion = Number(body.toVersion);
      if (!Number.isInteger(toVersion) || toVersion < 1) {
        return Response.json(
          { code: "INVALID_VERSION", message_fa: "شمارهٔ نسخه نامعتبر است" },
          { status: 422 },
        );
      }
      const policy = rollbackWheelPolicy(
        actor,
        toVersion,
        typeof body.reason === "string" ? body.reason : null,
      );
      return Response.json({ policy });
    }
    if (action === "priority") {
      const rule = upsertPriority(actor, (body.input ?? {}) as UpsertPriorityInput);
      return Response.json({ priority: rule });
    }
    if (action === "priority.pause") {
      const id = String(body.id ?? "");
      const rule = pausePriority(actor, id, body.paused === true);
      return Response.json({ priority: rule });
    }
    if (action === "priority.reset") {
      const id = String(body.id ?? "");
      const rule = resetPriority(actor, id);
      return Response.json({ priority: rule });
    }
    if (action === "campaign") {
      const campaign = upsertCampaign(actor, (body.input ?? {}) as UpsertCampaignInput);
      return Response.json({ campaign });
    }
    if (action === "simulate") {
      const result = simulateWheel((body.input ?? {}) as WheelSimulationInput, now);
      return Response.json({ simulation: result });
    }
    return Response.json(
      { code: "UNKNOWN_ACTION", message_fa: "عملیات نامعتبر است" },
      { status: 422 },
    );
  } catch (err) {
    if (err instanceof AppError) {
      return Response.json(err.toJSON(), { status: err.httpStatus });
    }
    throw err;
  }
}
