import { redirect } from "next/navigation";
import { listPlanReviewQueue, seedReviewDemo } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ReviewAdmin } from "./review-admin";
import "./review.css";

export const metadata = {
  title: "صف بررسی — پلن‌چیه؟",
  description: "بررسی تحریریهٔ پلن‌های در انتظار انتشار.",
};

/**
 * Editorial review queue (#30). Curator or admin only; guests go to login and
 * plain users return home (server-side gate, never just a UI hide).
 */
export default async function ReviewAdminPage() {
  seedReviewDemo();
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/auth?next=${encodeURIComponent("/admin/review")}`);
  }
  if (user.role !== "curator" && user.role !== "admin") {
    redirect("/home");
  }

  // Scope is mandatory for a curator (fail closed): an unscoped curator sees an
  // explicit "no scope assigned" state rather than a misleading empty queue.
  const unscoped =
    user.role === "curator" && (!user.reviewWorlds || user.reviewWorlds.length === 0);

  const queue = unscoped
    ? []
    : await listPlanReviewQueue({
        userId: user.userId,
        role: user.role,
        reviewWorlds: user.reviewWorlds,
      });

  return <ReviewAdmin queue={queue} unscoped={unscoped} />;
}
