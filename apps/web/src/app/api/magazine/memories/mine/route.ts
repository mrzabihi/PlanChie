import { listMyMemories } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";
import { artChoiceSrc } from "@/lib/plan-art";

/** GET /api/magazine/memories/mine — the owner's memories (all statuses). */
export async function GET() {
  return runMagazineAction(async (actor) => {
    const items = await listMyMemories(actor.userId);
    // RG02 — resolve each memory's linked-plan sticker to a public URL on the
    // server so the studio card shows the same sticker after re-login.
    return { items: items.map((m) => ({ ...m, artSrc: artChoiceSrc(m.artChoice) })) };
  });
}
