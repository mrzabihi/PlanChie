import { updateMemoryPrivate } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/**
 * PATCH /api/magazine/memories/[id] — owner edits the PRIVATE copy only.
 * The consented public snapshot is never touched by this route.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return runMagazineAction(async (actor) => {
    const body = (await req.json()) as Record<string, unknown>;
    return updateMemoryPrivate({ ...body, memoryId: id }, actor);
  });
}
