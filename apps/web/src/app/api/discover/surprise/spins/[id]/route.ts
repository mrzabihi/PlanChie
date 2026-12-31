import { NextResponse } from "next/server";
import { getSpin } from "@planchie/core/discovery/surprise-wheel";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appErrorResponse } from "@/lib/http/error-response";
import { AppError } from "@planchie/shared";

/**
 * GET /api/discover/surprise/spins/[id] — owner-only spin read.
 *
 * Returns `pending` before `revealAt`, then the result (or a failure reason).
 * A foreign spin id is a 404 (no existence probe). The response is private and
 * never publicly cached.
 */
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const user = await getCurrentUser();
  try {
    const result = getSpin(id, { userId: user?.userId ?? null }, Date.now());
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    if (err instanceof AppError) return appErrorResponse(err);
    throw err;
  }
}
