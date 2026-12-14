import { NextResponse } from "next/server";
import { logoutAdmin } from "@planchie/core/admin";
import { clearAdminSessionCookie, readAdminSessionToken } from "@/lib/admin/cookies";
import { guardOrigin } from "@/lib/admin/origin-guard";

export async function POST(req: Request) {
  const csrf = guardOrigin(req);
  if (csrf) return csrf;
  const token = await readAdminSessionToken();
  if (token) await logoutAdmin(token);
  await clearAdminSessionCookie();
  return NextResponse.json({ ok: true });
}
