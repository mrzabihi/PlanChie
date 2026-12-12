import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import {
  seedMagazineDemo,
  type MagazineActor,
  type MagazinePermission,
} from "@planchie/core";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * Map the session role to the magazine actor's atomic permissions.
 * Mirrors the production permission matrix (RFP/Gherkin blueprint):
 *   admin   → everything
 *   curator → review (category-scoped), publish, showcase
 *   user    → write drafts, edit own articles
 */
const ROLE_PERMISSIONS: Record<string, MagazinePermission[]> = {
  admin: [
    "article.create",
    "article.edit.own",
    "article.review.category",
    "article.publish",
    "article.unpublish",
    "homepage.publish",
    "story.review.submitted",
    "league.manage",
    "league.judge",
    "league.score.adjust",
    "league.result.finalize",
  ],
  curator: [
    "article.publish",
    "homepage.publish",
    "article.review.category",
    "league.judge",
  ],
  user: ["article.create", "article.edit.own"],
};

export function buildMagazineActor(user: CurrentUser): MagazineActor {
  return {
    userId: user.userId,
    permissions: ROLE_PERMISSIONS[user.role] ?? ROLE_PERMISSIONS.user!,
  };
}

type MagazineActionResult = Record<string, unknown>;

/**
 * Shared runner for authenticated magazine API actions:
 *  - lazily seeds the demo magazine (no-op outside dev mode),
 *  - resolves the session and maps it to a MagazineActor,
 *  - maps AppError to its HTTP status, logs anything unexpected.
 */
export async function runMagazineAction(
  action: (actor: MagazineActor, user: CurrentUser) => Promise<MagazineActionResult>,
): Promise<NextResponse> {
  seedMagazineDemo();

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }

  try {
    const result = await action(buildMagazineActor(user), user);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "magazine action failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}