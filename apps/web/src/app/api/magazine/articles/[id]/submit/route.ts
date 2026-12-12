import { submitMagazineArticleForReview } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/** POST /api/magazine/articles/[id]/submit — author sends draft to review. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return runMagazineAction(async (actor) => {
    const body = (await req.json()) as Record<string, unknown>;
    return submitMagazineArticleForReview({ ...body, articleId: id }, actor);
  });
}