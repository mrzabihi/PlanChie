import { adminCancelInvite } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * POST /api/admin/invitations/[id]/cancel — admin-only invite cancellation.
 * Re-checks the role server-side (never trusts the client); cancelling an
 * invite also revokes every active grant for it.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." }, { status: 401 });
  }
  if (user.role !== "admin") {
    return Response.json({ code: "FORBIDDEN", message_fa: "دسترسی مجاز نیست." }, { status: 403 });
  }

  const { id } = await params;
  try {
    await adminCancelInvite(id);
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "INVITATION_INVALID") {
      return Response.json({ code, message_fa: "دعوت معتبر نیست." }, { status: 404 });
    }
    return Response.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره." }, { status: 500 });
  }

  return Response.json({ ok: true });
}
