import { getMyLeague } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return runMagazineAction(async (actor) => {
    const view = await getMyLeague(actor.userId, slug);
    return { view };
  });
}
