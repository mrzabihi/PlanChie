import { NextResponse } from "next/server";
import { beginAdminSetup } from "@planchie/core/admin";
import { AppError } from "@planchie/shared";
import { getCurrentAdmin } from "@/lib/admin/session";

export async function GET() {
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
