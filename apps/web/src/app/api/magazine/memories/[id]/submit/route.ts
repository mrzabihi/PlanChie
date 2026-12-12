import { submitMemoryForPublication } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/**
 * POST /api/magazine/memories/[id]/submit — owner submits a consent snapshot
 * for magazine publication. `consent: true` is mandatory; the public title and
 * body are the sanitized version (names/locations removed by the owner).
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return runMagazineAction(async (actor) => {
    const body = (await req.json()) as Record<string, unknown>;
    return submitMemoryForPublication({ ...body, memoryId: id }, actor);
  });
}
