import { NextResponse } from "next/server";
import { getLastResult } from "@planchie/core/discovery/surprise-wheel";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * GET /api/discover/surprise/last — last-result recovery for refresh and
 * multiple tabs. Owner-only (server session); returns null for a guest or when
 * no revealed spin exists. Private, never publicly cached.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  const result = getLastResult({ userId: user?.userId ?? null }, Date.now());
  return NextResponse.json(
    { result },
    { status: 200, headers: { "Cache-Control": "private, no-store" } },
  );
}
