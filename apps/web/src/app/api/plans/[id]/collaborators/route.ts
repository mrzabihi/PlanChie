import { NextResponse } from "next/server";
import {
  addCollaborator,
  listCollaborators,
  removeCollaborator,
  setCollaboratorRole,
  type CollaboratorRole,
} from "@planchie/core";
import { AppError } from "@planchie/shared";
import { getCurrentUser } from "@/lib/auth/current-user";
import { logger } from "@/lib/logger";

/**
 * Plan collaborators — «با چه کسانی» (gap G2).
 *
 *   GET    /api/plans/[id]/collaborators          — list (host view)
 *   POST   /api/plans/[id]/collaborators          — add { userId, role }
 *   PATCH  /api/plans/[id]/collaborators          — change role { userId, role }
 *   DELETE /api/plans/[id]/collaborators?userId=… — remove
 *
 * Authorization is enforced in the usecase: only the plan's host may mutate.
 * The plan id in the URL is never trusted on its own.
 */

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      response: NextResponse.json(
        { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی" },
        { status: 401 },
      ),
    };
  }
  return { user, response: null };
}

function fail(err: unknown, ctx: string) {
  if (err instanceof AppError) {
    return NextResponse.json(err.toJSON(), { status: err.httpStatus });
  }
  logger.error({ err }, ctx);
  return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره" }, { status: 500 });
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, response } = await requireUser();
  if (!user) return response;
  const { id } = await params;
  try {
    const collaborators = await listCollaborators(id, { userId: user.userId, role: user.role });
    return NextResponse.json({ ok: true, collaborators });
  } catch (err) {
    return fail(err, "list collaborators failed");
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, response } = await requireUser();
  if (!user) return response;
  const { id } = await params;
  try {
    const body = (await req.json()) as { userId?: unknown; role?: unknown };
    if (typeof body.userId !== "string" || !body.userId) {
      return NextResponse.json(
        { code: "VALIDATION_FAILED", message_fa: "کاربر را انتخاب کن" },
        { status: 422 },
      );
    }
    const role = (typeof body.role === "string" ? body.role : "co_host") as CollaboratorRole;
    const collaborator = await addCollaborator(id, body.userId, role, user.userId);
    return NextResponse.json({ ok: true, collaborator }, { status: 201 });
  } catch (err) {
    return fail(err, "add collaborator failed");
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, response } = await requireUser();
  if (!user) return response;
  const { id } = await params;
  try {
    const body = (await req.json()) as { userId?: unknown; role?: unknown };
    if (typeof body.userId !== "string" || typeof body.role !== "string") {
      return NextResponse.json(
        { code: "VALIDATION_FAILED", message_fa: "کاربر و نقش را مشخص کن" },
        { status: 422 },
      );
    }
    const collaborator = await setCollaboratorRole(
      id,
      body.userId,
      body.role as CollaboratorRole,
      user.userId,
    );
    return NextResponse.json({ ok: true, collaborator });
  } catch (err) {
    return fail(err, "set collaborator role failed");
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, response } = await requireUser();
  if (!user) return response;
  const { id } = await params;
  try {
    const userId = new URL(req.url).searchParams.get("userId");
    if (!userId) {
      return NextResponse.json(
        { code: "VALIDATION_FAILED", message_fa: "کاربر را مشخص کن" },
        { status: 422 },
      );
    }
    await removeCollaborator(id, userId, user.userId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err, "remove collaborator failed");
  }
}
