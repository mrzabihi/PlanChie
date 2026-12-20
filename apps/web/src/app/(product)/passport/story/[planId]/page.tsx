import { notFound, redirect } from "next/navigation";
import { getPlan, listStamps, buildExperienceStory } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { appUrl } from "@/lib/config/domains";
import { stickerPath } from "@/lib/sticker-assets";
import { ExperienceStoryCard } from "@/components/story/experience-story-card";
import "../../../plans/[id]/story/story.css";

export const metadata = { title: "اشتراک‌گذاری تجربه" };
export const dynamic = "force-dynamic";

/**
 * Experience story builder — owner-only, per recorded experience.
 *
 * The experience must be one the owner actually earned a stamp for (a real
 * recorded experience), so we look it up in the owner's own stamps. A private
 * plan never produces a public share link. Location detail follows the plan's
 * visibility: a public plan may show the venue; a private/confidential plan
 * hides location entirely. The exact address is never part of the card data.
 */
export default async function ExperienceStoryPage({
  params,
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(loginHref(`/passport/story/${planId}`));

  // Ownership: the experience must be in the owner's own stamps.
  const stamp = (await listStamps(user.userId)).find((s) => s.planId === planId);
  if (!stamp) notFound();

  const plan = await getPlan(planId);
  if (!plan) notFound();

  const isPublic = plan.visibility === "public";
  const coverImageUrl =
    plan.artChoice?.kind === "sticker" && typeof plan.artChoice.id === "number"
      ? stickerPath(plan.artChoice.id)
      : null;

  const data = buildExperienceStory({
    experienceId: plan.id,
    title: plan.title,
    world: plan.world,
    occurredAt: plan.endsAt ? plan.endsAt.toISOString() : stamp.earnedAt,
    venueName: plan.location?.venueName ?? null,
    // The plan read model exposes no city today; pass null honestly.
    city: null,
    coverImageUrl,
    // No real route/map source yet — the card falls back to the photo.
    routePolyline: null,
    mapSnapshotUrl: null,
    companions: [],
    stampLabel: "تجربه ثبت شد",
    // A public plan may be linked; a private one never gets a public URL.
    shareUrl: isPublic ? appUrl(`/plans/${plan.id}`) : null,
    // Public plan → venue allowed; private/confidential → hidden.
    locationVisibility: isPublic ? "city" : "hidden",
  });

  if (!data) notFound();

  return (
    <div className="container story-page">
      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">اشتراک‌گذاری تجربه</h1>
          <p className="page-head__lead">
            یک تصویر ۹:۱۶ از «{plan.title}» برای استوری؛ ساخته‌شده از دادهٔ واقعی همین تجربه.
          </p>
        </div>
      </header>

      <ExperienceStoryCard data={data} />
    </div>
  );
}
