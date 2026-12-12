import { listMyMemories } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/** GET /api/magazine/memories/mine — the owner's memories (all statuses). */
export async function GET() {
  return runMagazineAction(async (actor) => {
    const items = await listMyMemories(actor.userId);
    return { items };
  });
}
