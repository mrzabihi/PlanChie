import { NextResponse } from "next/server";
import { checkDbHealth } from "@planchie/db";

/** Readiness probe — dependencies reachable. */
export async function GET() {
  const dbOk = await checkDbHealth();
  if (!dbOk) {
    return NextResponse.json({ status: "not_ready", db: "down" }, { status: 503 });
  }
  return NextResponse.json({ status: "ready", db: "up" });
}
