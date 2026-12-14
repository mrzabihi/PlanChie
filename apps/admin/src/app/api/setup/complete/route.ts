import { NextResponse } from "next/server";
import { completeAdminSetup } from "@planchie/core/admin";
import { AppError } from "@planchie/shared";
import { clearAdminSessionCookie } from "@/lib/admin/cookies";
import { getCurrentAdmin } from "@/lib/admin/session";
import { guardOrigin } from "@/lib/admin/origin-guard";

export async function POST(req: Request) {
  const csrf = guardOrigin(req);
  if (csrf) return csrf;
  try {
    const principal = await getCurrentAdmin();
    if (!principal) throw new AppError("UNAUTHENTICATED", "برای این کار باید وارد شوی.");

    const body: unknown = await req.json();
    const raw = (body ?? {}) as Record<string, unknown>;
    await completeAdminSetup(principal.adminId, {
      newPassword: typeof raw.newPassword === "string" ? raw.newPassword : "",
      totpSecret: typeof raw.totpSecret === "string" ? raw.totpSecret : "",
      totpCode: typeof raw.totpCode === "string" ? raw.totpCode : "",
    });

    // Credential change revokes all sessions; drop the cookie and re-login.
    await clearAdminSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json(err.toJSON(), { status: err.httpStatus });
    }
    return NextResponse.json({ code: "INTERNAL", message_fa: "خطای غیرمنتظره." }, { status: 500 });
  }
}
