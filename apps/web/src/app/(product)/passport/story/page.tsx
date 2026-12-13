import { redirect } from "next/navigation";
import { syncReadyStamp } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { appUrl } from "@/lib/config/domains";
import { buildPassportProfile } from "@/lib/passport/build-profile";
import { PassportStoryCard } from "@/components/story/passport-story-card";
import "../../plans/[id]/story/story.css";

export const metadata = { title: "کارت استوری گذرنامه" };
export const dynamic = "force-dynamic";

/**
 * Passport story builder — owner-only. Renders the owner's OWN passport
 * identity (real active avatar, name, city, counts, ready stamp) as a 1080×1920
 * share card. No other user's data is ever read; the avatar is the same active
 * image the passport shows, so changing the profile image changes this card.
 */
export default async function PassportStoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/passport/story"));

  const [profile, readyStamp] = await Promise.all([
    buildPassportProfile(user.userId),
    syncReadyStamp(user.userId),
  ]);

  return (
    <div className="container story-page">
      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">کارت استوری گذرنامه</h1>
          <p className="page-head__lead">
            یک تصویر ۹:۱۶ از گذرنامهٔ تجربه‌هایت برای استوری اینستاگرام.
          </p>
        </div>
      </header>

      <PassportStoryCard
        data={{
          firstNameFa: profile.firstNameFa ?? null,
          lastNameFa: profile.lastNameFa ?? null,
          cityFa: profile.cityFa ?? null,
          avatarSrc: profile.avatar ?? null,
          experiences: profile.completed ?? 0,
          plans: profile.created ?? 0,
          ready: Boolean(readyStamp),
          profileUrl: appUrl("/passport"),
        }}
      />
    </div>
  );
}
