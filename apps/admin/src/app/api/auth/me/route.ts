import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/admin/session";

export async function GET() {
  const principal = await getCurrentAdmin();
  if (!principal) {
    return NextResponse.json(
      { code: "UNAUTHENTICATED", message_fa: "برای این کار باید وارد شوی." },
      { status: 401 },
    );
  }
  return NextResponse.json({
    username: principal.username,
    roles: principal.roles,
    mustChangePassword: principal.mustChangePassword,
  });
}
