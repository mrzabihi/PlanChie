import { reviewMagazineArticle } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/**
 * POST /api/magazine/articles/[id]/review — editor approves / bounces back /
 * rejects. Reviewers can never review their own article and can only touch
 * their own category (spec §7).
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return runMagazineAction(async (actor) => {
    const body = (await req.json()) as Record<string, unknown>;
    return reviewMagazineArticle({ ...body, articleId: id }, actor);
  });
}