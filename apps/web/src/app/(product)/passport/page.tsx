import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getPlan,
  listClaimableExperiences,
  listPassportExperiences,
  listPassportShares,
  listStamps,
  syncReadyStamp,
} from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { PassportElement } from "@/components/passport/passport-element";
import { PassportBookSwitch } from "@/components/passport/passport-book-switch";
import { ConceptStrip } from "@/components/passport/concept-strip";
import { DemoEarnPrompt } from "@/components/passport/demo-earn-prompt";
import { ClaimPrompt } from "@/components/passport/claim-prompt";
import { ExperienceIndex } from "@/components/passport/experience-index";
import { ShareManager } from "@/components/passport/share-manager";
import { buildPassportProfile } from "@/lib/passport/build-profile";
import { buildPassportBookData } from "@/lib/passport/build-book";
import { isPassportOpenParam } from "@/lib/passport/open-param";
import { conceptsForWorlds } from "@/lib/passport/world-concepts";
import { artChoiceSrc } from "@/lib/plan-art";
import { demoStampable, isDemoStamp } from "@/lib/passport/stamp-meta";
import "./passport.css";
import "./passport-book.css";

export const metadata = { title: "گذرنامهٔ تجربه‌ها" };
export const dynamic = "force-dynamic";

export default async function PassportPage({
  searchParams,
}: {
  searchParams: Promise<{
    open?: string | string[];
    role?: string | string[];
    year?: string | string[];
    world?: string | string[];
    page?: string | string[];
  }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/passport"));
  const params = await searchParams;
  const openBooklet = isPassportOpenParam(params.open);

  // PS06 — filters live in the URL so an unrelated refresh keeps them.
  const first = (v: string | string[] | undefined): string | null =>
    Array.isArray(v) ? (v[0] ?? null) : (v ?? null);
  const roleRaw = first(params.role);
  const role = roleRaw === "hosted" || roleRaw === "attended" ? roleRaw : "all";
  const yearRaw = first(params.year);
  const yearNum = yearRaw && yearRaw.trim() !== "" ? Number(yearRaw) : null;
  const year = yearNum !== null && Number.isFinite(yearNum) ? yearNum : null;
  const world = first(params.world);
  const pageRaw = first(params.page);
  const pageNum = pageRaw && pageRaw.trim() !== "" ? Number(pageRaw) : 1;
  const page = Number.isFinite(pageNum) ? pageNum : 1;

  const [profile, readyStamp, book] = await Promise.all([
    buildPassportProfile(user.userId),
    syncReadyStamp(user.userId),
    buildPassportBookData(user.userId),
  ]);
  const demo = demoStampable();
  const allStamps = await listStamps(user.userId);
  const earned = allStamps.some((s) => isDemoStamp(s.planId));
  // PS06 — the owner's experience index (filters, stable order, global total).
  const rawExperiences = await listPassportExperiences(user.userId, {
    role,
    year,
    world,
    page,
  });
  // RG02 — resolve each experience's persisted sticker choice to a public URL
  // on the server so the passport index shows the same sticker after re-login.
  const experiences = {
    ...rawExperiences,
    items: rawExperiences.items.map((item) => ({
      ...item,
      artSrc: artChoiceSrc(item.artChoice),
    })),
  };
  // PS07 — secure shareable keepsake: owner's shares + shareable experiences.
  const shares = await listPassportShares(user.userId);
  const shareableExperiences = (profile.stamps ?? [])
    .filter((s) => !isDemoStamp(s.id))
    .map((s) => ({ planId: s.id, title: s.title }));
  // PS05 — ended experiences the member may answer for (deferred stays visible).
  const claimable = await listClaimableExperiences(user.userId);
  const claimItems = claimable.map((c) => ({
    planId: c.planId,
    title: c.title,
    world: c.world,
    endsAt: c.endsAt,
    claimStatus: c.claim?.status ?? null,
    hasStamp: c.hasStamp,
  }));

  // Decorative concept stickers for the REAL worlds the user has experienced.
  // Read each recorded experience's plan world; never invent a world.
  const worlds = (
    await Promise.all(
      (profile.stamps ?? [])
        .filter((s) => !isDemoStamp(s.id))
        .map(async (s) => (await getPlan(s.id).catch(() => null))?.world ?? null),
    )
  ).filter((w): w is string => Boolean(w));
  const worldConcepts = conceptsForWorlds([...new Set(worlds)]);
  // Only REAL recorded experiences are shareable — the labeled demo stamp has
  // no real plan behind it, so it never gets a share link.
  const shareableStamps = (profile.stamps ?? []).filter((s) => !isDemoStamp(s.id));
  // RG02 — the same sticker the host picked on the plan shows on the stamp row.
  const stampArt = new Map(
    await Promise.all(
      shareableStamps.map(async (s) => {
        const detail = await getPlan(s.id).catch(() => null);
        return [s.id, artChoiceSrc(detail?.artChoice ?? null)] as const;
      }),
    ),
  );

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
        <PassportElement profile={profile} open={openBooklet} />
        {readyStamp ? (
          <span className="passport-ready-stamp" aria-label="وضعیت: آماده به کار">
            آماده به کار
          </span>
        ) : null}
      </div>

      <section className="passport-vintage" aria-labelledby="passport-vintage-title">
        <h2 id="passport-vintage-title" className="passport-vintage__title">
          مُهرهای گذرنامه
        </h2>
        <p className="passport-vintage__lead">
          هر مُهر یک تجربهٔ واقعی است — با تاریخ و سریال یکتای خودش. صفحه‌ها را ورق بزن و روی
          هر مُهر بزن تا جزئیاتش را ببینی.
        </p>
        <PassportBookSwitch data={book} />
      </section>

      <ConceptStrip concepts={worldConcepts} />

      <div className="passport-actions">
        <Link href="/passport/story" className="btn btn--soft">
          ساخت کارت استوری اینستاگرام
        </Link>
      </div>

      {shareableStamps.length > 0 ? (
        <section className="passport-experiences" aria-labelledby="passport-experiences-title">
          <h2 id="passport-experiences-title" className="passport-experiences__title">
            تجربه‌های ثبت‌شده
          </h2>
          <ul className="passport-experiences__list">
            {shareableStamps.map((stamp) => (
              <li key={stamp.id} className="passport-experiences__item">
                {stampArt.get(stamp.id) ? (
                  <img
                    src={stampArt.get(stamp.id) ?? undefined}
                    alt=""
                    width={44}
                    height={44}
                    loading="lazy"
                    decoding="async"
                    className="sticker-thumb"
                    style={{ width: 44, height: 44 }}
                  />
                ) : null}
                <div className="passport-experiences__meta">
                  <span className="passport-experiences__name">{stamp.title}</span>
                  <span className="passport-experiences__sub">
                    {[stamp.city, stamp.date].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <Link
                  href={`/passport/story/${stamp.id}`}
                  className="passport-experiences__share"
                >
                  اشتراک‌گذاری تجربه
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ExperienceIndex data={experiences} />

      <ShareManager
        experiences={shareableExperiences}
        initialShares={shares.map((s) => ({
          id: s.id,
          planId: s.planId,
          card: s.card as Record<string, string | undefined>,
          revokedAt: s.revokedAt,
          createdAt: s.createdAt,
        }))}
      />

      <ClaimPrompt items={claimItems} initialStamps={allStamps.length} />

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
