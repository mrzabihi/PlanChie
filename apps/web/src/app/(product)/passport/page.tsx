import Link from "next/link";
import { redirect } from "next/navigation";
import { listStamps, syncReadyStamp } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { PassportElement } from "@/components/passport/passport-element";
import { DemoEarnPrompt } from "@/components/passport/demo-earn-prompt";
import { buildPassportProfile } from "@/lib/passport/build-profile";
import { demoStampable, isDemoStamp } from "@/lib/passport/stamp-meta";
import "./passport.css";

export const metadata = { title: "گذرنامهٔ تجربه‌ها" };
export const dynamic = "force-dynamic";

export default async function PassportPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/passport"));

  const [profile, readyStamp] = await Promise.all([
    buildPassportProfile(user.userId),
    syncReadyStamp(user.userId),
  ]);
  const demo = demoStampable();
  const earned = listStamps(user.userId).some((s) => isDemoStamp(s.planId));

  return (
    <div className="container">
      <header className="page-head">
        <span className="eyebrow">گذرنامه</span>
        <h1 className="page-head__title">گذرنامهٔ تجربه‌ها</h1>
        <p className="page-head__lead">
          هر تجربه‌ای که تمامش کنی، یک مُهر می‌خورد. گذرنامه فقط مال توست و هیچ‌کس دیگری آن را
          نمی‌بیند.
        </p>
      </header>

      <div className="passport-stage">
        <PassportElement profile={profile} />
        {readyStamp ? (
          <span className="passport-ready-stamp" aria-label="وضعیت: آماده به کار">
            آماده به کار
          </span>
        ) : null}
      </div>

      <div className="passport-actions">
        <Link href="/passport/story" className="btn btn--soft">
          ساخت کارت استوری اینستاگرام
        </Link>
      </div>

      <DemoEarnPrompt
        demo={{ id: demo.id, title: demo.title, world: demo.world }}
        earned={earned}
      />

      <p className="passport__privacy subtle">
        گذرنامه خصوصی است — فقط خودت آن را می‌بینی؛ هیچ‌کس دیگری به آن دسترسی ندارد.
      </p>
    </div>
  );
}
