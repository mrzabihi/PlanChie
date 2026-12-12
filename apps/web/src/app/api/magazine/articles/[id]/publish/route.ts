import { publishMagazineArticle } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/**
 * POST /api/magazine/articles/[id]/publish — editor publishes an approved
 * article. Idempotent per (article, version): republishing the same version
 * returns alreadyPublished: true (spec §7, scenario 7).
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return runMagazineAction(async (actor) =>
    publishMagazineArticle({ articleId: id }, actor),
  );
}