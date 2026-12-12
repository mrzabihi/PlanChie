import { NextResponse } from "next/server";
import {
  readNeshanConfig,
  setNeshanServiceOverride,
  type NeshanService,
} from "@planchie/core/geo";
import { getCurrentUser } from "@/lib/auth/current-user";
import { maskKey } from "@/lib/neshan/respond";
import { neshanCacheClear, neshanCacheStats } from "@/lib/neshan/fetch";

/**
 * GET    /api/admin/neshan/config — full config incl. masked key + toggles + cache.
 * POST   /api/admin/neshan/config — set per-service toggles / clear cache (admin only).
 *
 * Toggles persist in the server-process dev store (`globalThis`) so a browser
 * refresh keeps them; they genuinely gate the proxy + frontend, and they are
 * NOT a source of truth for the service key (that stays in env).
 */
export const dynamic = "force-dynamic";

const SERVICES: NeshanService[] = ["search", "geocoding", "routing", "region"];

async function adminGate() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }
  if (user.role !== "admin") {
    return NextResponse.json(
      { code: "FORBIDDEN", message_fa: "دسترسی مجاز نیست." },
      { status: 403 },
    );
  }
  return null;
}

export async function GET() {
  const denied = await adminGate();
  if (denied) return denied;

  const c = readNeshanConfig();
  const cache = neshanCacheStats();
  return NextResponse.json(
    {
      ok: true,
      configured: c.configured,
      serviceKeyMasked: maskKey(c.serviceKey),
      mapKeyPresent: c.mapKey !== null,
      baseUrl: c.baseUrl,
      services: c.services,
      cache,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const denied = await adminGate();
  if (denied) return denied;

  let body: { services?: Partial<Record<NeshanService, boolean>>; clearCache?: boolean };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { code: "VALIDATION_FAILED", message_fa: "بدنهٔ درخواست معتبر نیست." },
      { status: 400 },
    );
  }

  let cleared = 0;
  if (body?.clearCache === true) {
    cleared = neshanCacheClear();
  }

  const changes = body?.services;
  if (changes && typeof changes === "object") {
    for (const s of SERVICES) {
      if (typeof changes[s] === "boolean") setNeshanServiceOverride(s, changes[s] as boolean);
    }
  }

  return NextResponse.json({
    ok: true,
    services: readNeshanConfig().services,
    cacheCleared: cleared,
  });
}
