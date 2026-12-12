import { NextResponse } from "next/server";
import { AppError } from "@planchie/shared";
import { seedContentDemo, type ContentActor, type ContentPermission } from "@planchie/core";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * Map the session role to the content actor's atomic permissions.
 * Content curation (category / banner / featured plan) is admin-only —
 * mirrored from the production permission matrix.
 */
const ROLE_PERMISSIONS: Record<string, ContentPermission[]> = {
  admin: ["content.manage"],
  curator: [],
  user: [],
};

export function buildContentActor(user: CurrentUser): ContentActor {
  return {
    userId: user.userId,
    permissions: ROLE_PERMISSIONS[user.role] ?? [],
  };
}

type ContentActionResult = Record<string, unknown>;

/**
 * Shared runner for authenticated content-admin actions:
 *  - lazily seeds the demo content (no-op outside dev mode),
 *  - resolves the session and maps it to a ContentActor,
 *  - maps AppError to its HTTP status, logs anything unexpected.
 */
export async function runContentAction(
  action: (actor: ContentActor, user: CurrentUser) => Promise<ContentActionResult>,
): Promise<NextResponse> {
  seedContentDemo();

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }

  try {
    const result = await action(buildContentActor(user), user);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    logger.error({ err }, "content action failed");
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
  }
}
