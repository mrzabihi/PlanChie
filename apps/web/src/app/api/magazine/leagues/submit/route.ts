import { submitWork } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return runMagazineAction((actor) => submitWork(body, actor));
}
