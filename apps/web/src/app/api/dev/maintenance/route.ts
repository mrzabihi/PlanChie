import { NextResponse } from "next/server";
import { readMaintenanceConfig } from "@/lib/config/maintenance";

/**
 * Dev-only maintenance toggle (proves the 503 gate locally without editing
 * env). Never compiled into a production build: the route 404s when
 * NODE_ENV === "production".
 */
export const dynamic = "force-dynamic";

interface Override {
  active?: boolean;
  scope?: "all" | "landing" | "app";
  retryAfter?: number | null;
  endAt?: number | null;
  message?: string | null;
}

function notFoundInProd() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return null;
}

export async function GET() {
  const blocked = notFoundInProd();
  if (blocked) return blocked;
  const cfg = readMaintenanceConfig();
  return NextResponse.json({
    active: cfg.active,
    scope: cfg.scope,
    source: cfg.source,
    retryAfter: cfg.retryAfter,
  });
}

export async function POST(req: Request) {
  const blocked = notFoundInProd();
  if (blocked) return blocked;

  let body: Override = {};
  try {
    body = (await req.json()) as Override;
  } catch {
    /* empty body → deactivate */
  }

  const g = globalThis as { __planchieMaintenance?: Override };
  if (body.active === false || body.active === undefined) {
    delete g.__planchieMaintenance;
  } else {
    g.__planchieMaintenance = {
      active: true,
      scope: body.scope ?? "all",
      retryAfter: body.retryAfter ?? null,
      endAt: body.endAt ?? null,
      message: body.message ?? null,
    };
  }

  return NextResponse.json({ ok: true, ...readMaintenanceConfig() });
}
