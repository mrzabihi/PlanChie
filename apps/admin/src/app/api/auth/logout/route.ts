import { NextResponse } from "next/server";
import { logoutAdmin } from "@planchie/core/admin";
import { clearAdminSessionCookie, readAdminSessionToken } from "@/lib/admin/cookies";

export async function POST() {
  const token = await readAdminSessionToken();
  if (token) await logoutAdmin(token);
  await clearAdminSessionCookie();
  return NextResponse.json({ ok: true });
}
