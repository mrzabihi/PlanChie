import { listMyArticles } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/** GET /api/magazine/articles/mine — the author's studio: drafts, in-review, published. */
export async function GET() {
  return runMagazineAction(async (_actor, user) => ({
    items: await listMyArticles(user.userId),
  }));
}