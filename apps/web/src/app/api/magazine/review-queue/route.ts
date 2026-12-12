import { listReviewQueue } from "@planchie/core";
import { runMagazineAction } from "@/lib/magazine/server";

/**
 * GET /api/magazine/review-queue — submitted articles plus pending versions
 * of published ones, scoped to the reviewer (never own articles, never
 * other categories — spec §7, scenario 2).
 */
export async function GET() {
  return runMagazineAction(async (actor) => ({
    items: await listReviewQueue(actor),
  }));
}