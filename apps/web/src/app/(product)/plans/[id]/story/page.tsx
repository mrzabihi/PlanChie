import { notFound, redirect } from "next/navigation";
import { getPlan } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { appUrl } from "@/lib/config/domains";
import { stickerPath } from "@/lib/sticker-assets";
import { StoryCard } from "@/components/story/story-card";
import "./story.css";

export const metadata = { title: "کارت استوری" };
export const dynamic = "force-dynamic";

/**
 * Story card builder — host-only. A private plan cannot produce a public share
 * card, so we refuse it here (the same rule is enforced by the invite page).
 */
export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/auth?next=/plans/${id}/story`);

  const plan = await getPlan(id);
  if (!plan) notFound();
  if (plan.hostId !== user.userId) notFound();

  const stickerSrc =
    plan.artChoice?.kind === "sticker" && typeof plan.artChoice.id === "number"
      ? stickerPath(plan.artChoice.id)
      : null;

  const dateLabel = plan.startsAt
    ? new Intl.DateTimeFormat("fa-IR", {
        calendar: "persian",
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(plan.startsAt)
    : null;

  const timeLabel = plan.startsAt
    ? new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" }).format(
        plan.startsAt,
      )
    : null;

  return (
    <div className="container story-page">
      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">کارت استوری</h1>
          <p className="page-head__lead">
            یک تصویر ۹:۱۶ برای معرفی «{plan.title}» در استوری اینستاگرام.
          </p>
        </div>
      </header>

      <StoryCard
        data={{
          title: plan.title,
          dateLabel,
          timeLabel,
          location: plan.visibility === "public" ? null : null,
          hostName: null,
          imageSrc: stickerSrc ?? null,
          eventUrl: appUrl(`/plans/${plan.id}`),
          tagline: "تو هم بیا؛ یه پلن واقعی بسازیم.",
        }}
      />
    </div>
  );
}
