import { createMemory } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/**
 * POST /api/magazine/memories — a member saves a memory (private-first).
 * Publishing is a separate action (…/[id]/submit) that requires consent.
 */
export async function POST(req: Request) {
  return runMagazineAction(async (actor) => {
    const body = (await req.json()) as Record<string, unknown>;
    return createMemory(body, actor);
  });
}
