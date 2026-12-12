import { editMagazineArticle } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/**
 * PATCH /api/magazine/articles/[id] — author edits their article.
 * Editing a published article creates a new version that waits for review
 * while the live version keeps serving (spec §7).
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return runMagazineAction(async (actor) => {
    const body = (await req.json()) as Record<string, unknown>;
    return editMagazineArticle({ ...body, articleId: id }, actor);
  });
}