import { redirect } from "next/navigation";
import { getPlan, syncReadyStamp } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { appUrl } from "@/lib/config/domains";
import { buildPassportProfile } from "@/lib/passport/build-profile";
import { readPassportBookData } from "@/lib/passport/build-book";
import { isDemoStamp } from "@/lib/passport/stamp-meta";
import {
  PassportStoryCard,
  type PassportStoryData,
  type StoryExperience,
  type StoryAvatar,
} from "@/components/story/passport-story-card";
import { VintageStoryCard } from "@/components/story/vintage-story-card";
import "../../plans/[id]/story/story.css";
import "../passport-book.css";

export const metadata = { title: "گذرنامهٔ تجربه‌های من" };
export const dynamic = "force-dynamic";

/** Resolve the stored avatar value into a canvas-drawable shape. */
function resolveAvatar(avatarUrl: string | null, initial: string): StoryAvatar {
  if (avatarUrl && avatarUrl.startsWith("initials:")) {
    return { kind: "initials", color: `#${avatarUrl.slice("initials:".length)}`, letter: initial };
  }
  if (avatarUrl && avatarUrl.startsWith("/")) {
    return { kind: "image", src: avatarUrl, letter: initial };
  }
  return { kind: "none", letter: initial };
}

/**
 * «گذرنامهٔ تجربه‌های من» — owner-only share page.
 *
 * Reads ONLY the owner's own real data: identity (name, city, avatar), real
 * counts (completed experiences, created plans), and the owner's REAL recorded
 * experiences (demo stamps excluded). Each experience is enriched with its
 * plan's real title + location + start date so the card never invents a place
 * or time. No national id, phone, email, exact address, QR, or invite token is
 * ever passed to the card.
 */
export default async function PassportStoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/passport/story"));

  const [profile, readyStamp] = await Promise.all([
    buildPassportProfile(user.userId),
    syncReadyStamp(user.userId),
  ]);
  const book = readPassportBookData(user.userId);

  const initial = (profile.firstNameFa ?? "پ").slice(0, 1);
  const avatar = resolveAvatar(profile.avatar ?? null, initial);

  // Real recorded experiences only — the labeled demo stamp has no real plan.
  const realStamps = (profile.stamps ?? []).filter((s) => !isDemoStamp(s.id));

  // Enrich each real stamp with its plan's real title + location + date.
  const enriched = await Promise.all(
    realStamps.map(async (stamp): Promise<StoryExperience> => {
      const plan = await getPlan(stamp.id).catch(() => null);
      const venue = plan?.location?.venueName ?? plan?.location?.addressBand ?? null;
      const city = venue ?? stamp.city ?? null;
      return {
        id: stamp.id,
        title: plan?.title ?? stamp.title,
        city,
        date: stamp.date,
        icon: stamp.icon,
      };
    }),
  );

  const data: PassportStoryData = {
    firstNameFa: profile.firstNameFa ?? null,
    lastNameFa: profile.lastNameFa ?? null,
    handle: profile.handle ?? null,
    cityFa: profile.cityFa ?? null,
    since: profile.since ?? null,
    avatar,
    experiences: profile.completed ?? 0,
    plans: profile.created ?? 0,
    ready: Boolean(readyStamp),
    experiencesList: enriched,
    profileUrl: appUrl("/passport"),
  };

  return (
    <div className="container story-page">
      <header className="page-head">
        <span className="eyebrow">گذرنامه</span>
        <h1 className="page-head__title">گذرنامهٔ تجربه‌های من</h1>
        <p className="page-head__lead">
          یک تصویر ۹:۱۶ از گذرنامهٔ تجربه‌هایت برای استوری اینستاگرام — با نام، شهر،
          شمار تجربه‌ها و مُهرهای واقعی‌ات.
        </p>
      </header>

      <PassportStoryCard data={data} />

      {book.total > 0 ? (
        <section className="vintage-story-section" aria-labelledby="vintage-story-title">
          <h2 id="vintage-story-title" className="passport-vintage__title">
            کارت استوری مُهرها
          </h2>
          <p className="passport-vintage__lead">
            نسخهٔ ۹:۱۶ با مُهرهای واقعی گذرنامه‌ات — تاریخ و سریال هر مُهر همان است که در
            گذرنامه ثبت شده.
          </p>
          <VintageStoryCard
            stamps={book.pages.flatMap((p) => p.stamps)}
            name={profile.firstNameFa ?? null}
            profileUrl={appUrl("/passport")}
          />
        </section>
      ) : null}
    </div>
  );
}
