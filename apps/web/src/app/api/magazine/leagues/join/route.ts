import { joinLeague } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return runMagazineAction((actor) => joinLeague(body, actor));
}
