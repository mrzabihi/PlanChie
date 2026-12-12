import { listStaffArticles } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/** GET /api/magazine/staff — the editorial admin's full article list. */
export async function GET() {
  return runMagazineAction(async (actor) => ({
    items: await listStaffArticles(actor),
  }));
}