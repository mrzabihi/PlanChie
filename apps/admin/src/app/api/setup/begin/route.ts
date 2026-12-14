import { NextResponse } from "next/server";
import { beginAdminSetup } from "@planchie/core/admin";
import { AppError } from "@planchie/shared";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";

/**
 * POST /api/setup/begin — generate a fresh TOTP secret for first-run setup.
 *
 * POST (not GET) so a cross-site navigation cannot trigger it: the origin guard
 * rejects a foreign Origin. The secret is stateless (not persisted until
 * /api/setup/complete), but a state-changing verb + CSRF check is the correct
 * shape for an endpoint that mints a credential.
 */
export async function POST(request: Request) {
  const csrf = guardOrigin(request);
  if (csrf) return csrf;
  try {
    const principal = await getCurrentAdmin();
    if (!principal) throw new AppError("UNAUTHENTICATED", "برای این کار باید وارد شوی.");
    const result = await beginAdminSetup(principal.adminId);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره." }, { status: 500 });
  }
}
