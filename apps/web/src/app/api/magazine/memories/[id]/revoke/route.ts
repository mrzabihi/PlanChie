import { revokeMemoryConsent } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/**
 * POST /api/magazine/memories/[id]/revoke — owner revokes consent. The public
 * version leaves public reads immediately; the private copy stays intact.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return runMagazineAction(async (actor) => {
    return revokeMemoryConsent({ memoryId: id }, actor);
  });
}
