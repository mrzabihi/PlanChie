import { NextResponse } from "next/server";
import { revokeSession } from "@planchie/core";
import { clearSessionCookie, readSessionToken } from "@/lib/auth/cookies";

export async function POST() {
  const token = await readSessionToken();
  if (token) await revokeSession(token);
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
