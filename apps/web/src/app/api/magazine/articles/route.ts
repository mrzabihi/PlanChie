import { createMagazineArticle } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/**
 * POST /api/magazine/articles — author saves an article (draft, v1).
 * Members default to origin "member"; editors who can publish may also
 * write editorial pieces.
 */
export async function POST(req: Request) {
  return runMagazineAction(async (actor) => {
    const body = (await req.json()) as Record<string, unknown>;
    const origin =
      typeof body.origin === "string"
        ? body.origin
        : actor.permissions.includes("article.publish")
          ? "editorial"
          : "member";
    return createMagazineArticle({ ...body, origin }, actor);
  });
}