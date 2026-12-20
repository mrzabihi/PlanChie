import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import {
  getAccountIdentity,
  getUserProfile,
  getProfileCompletion,
  listMyInvites,
  countMyUnread,
  hasProfilePhoto,
  syncReadyStamp,
  getMyRelationsOverview,
} from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { buildPassportProfile } from "@/lib/passport/build-profile";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { LogoutButton } from "./logout-button";
import { Interests } from "./interests";
import { LocationCard } from "./location-card";
import { IdentitySummary } from "./identity-summary";
import { ProfileStats, type ProfileStat } from "./profile-stats";
import { CompletionBar } from "./completion-bar";

export const metadata = { title: "زندگی من" };

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ field?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/profile"));

  const [account, profile, passport, invites, unread, completion, hasPhoto, readyStamp, relations] =
    await Promise.all([
      Promise.resolve(getAccountIdentity(user.userId)),
      Promise.resolve(getUserProfile(user.userId)),
      buildPassportProfile(user.userId),
      listMyInvites(user.userId),
      countMyUnread(user.userId),
      getProfileCompletion(user.userId),
      hasProfilePhoto(user.userId),
      // Award the «آماده به کار» stamp the moment the profile is 100% complete.
      syncReadyStamp(user.userId),
      // PR11 — friends, requests, owned groups, saved plans.
      getMyRelationsOverview(user.userId),
    ]);

  const params = await searchParams;
  const autoOpen = Boolean(params.field);

  const displayName = profile.firstNameFa ?? account?.displayName ?? "";
  const initial = profile.firstNameFa?.slice(0, 1) || account?.displayName?.slice(0, 1) || "پ";
  const breadcrumbs = getBreadcrumbs("/profile");

  const experiences = passport.completed ?? 0;
  const plans = passport.created ?? 0;
  const openInvites = invites.length;

  const location =
    profile.cityFa && profile.provinceFa
      ? `${profile.cityFa}، ${profile.provinceFa}`
      : profile.cityFa ?? profile.provinceFa ?? null;

  const stats: ProfileStat[] = [
    { key: "experiences", icon: "🎯", label: "تجربهٔ تکمیل‌شده", value: experiences, href: "/passport" },
    { key: "plans", icon: "📅", label: "پلن ساخته‌ام", value: plans, href: "/plans" },
    { key: "invites", icon: "🎟️", label: "دعوت‌نامهٔ فعال", value: openInvites, href: "/invites" },
    { key: "messages", icon: "🔔", label: "پیام‌ها و اعلان‌ها", value: unread, href: "/notifications", badge: unread },
  ];

  return (
    <div className="container pf">
      <Breadcrumbs items={breadcrumbs} />

      {/* Compact header: inbox + settings */}
      <header className="pf-head">
        <h1 className="pf-head__title">زندگی من</h1>
        <div className="pf-head__actions">
          <Link href="/notifications" className="pf-head__icon" aria-label="پیام‌ها و اعلان‌ها">
            <span aria-hidden="true">🔔</span>
            {unread > 0 ? (
              <span className="pf-head__badge" aria-hidden="true">
                {unread > 99 ? "99+" : unread}
              </span>
            ) : null}
          </Link>
          <Link href="/settings" className="pf-head__icon" aria-label="تنظیمات">
            <span aria-hidden="true">⚙️</span>
          </Link>
        </div>
      </header>

      {/* Identity summary card (edit sheet on demand) */}
      <IdentitySummary
        autoOpen={autoOpen}
        summary={{
          displayName,
          username: account?.handle ?? null,
          bio: profile.bio,
          location,
          initial,
          avatarUrl: profile.avatarUrl,
        }}
        initial={{
          firstNameFa: profile.firstNameFa ?? "",
          lastNameFa: profile.lastNameFa ?? "",
          firstNameEn: profile.firstNameEn ?? "",
          lastNameEn: profile.lastNameEn ?? "",
          birthDate: profile.birthDate ?? "",
          fatherNameFa: profile.fatherNameFa ?? "",
          cityFa: profile.cityFa ?? "",
          cityEn: profile.cityEn ?? "",
          provinceFa: profile.provinceFa ?? "",
          provinceEn: profile.provinceEn ?? "",
          countryFa: profile.countryFa ?? "",
          countryEn: profile.countryEn ?? "",
          bio: profile.bio ?? "",
          avatarUrl: profile.avatarUrl,
          hasPhoto,
          hasNationalId: Boolean(profile.nationalIdEnc),
          email: account?.email ?? null,
          mobileLabel: null,
          username: account?.handle ?? null,
          updatedAt: profile.updatedAt,
        }}
      />

      {/* Passport card — top of the page (layout A) */}
      <Link href="/passport?open=1" className="pf-passport" aria-label="مشاهدهٔ گذرنامهٔ من">
        <span className="pf-passport__thumb">
          <Image src="/planchie-v2/passport-cover.webp" alt="" width={64} height={85} />
        </span>
        <span className="pf-passport__body">
          <strong>گذرنامهٔ من</strong>
          <span className="pf-passport__counts">
            <span>
              <strong>{experiences}</strong> تجربه
            </span>
            <span>
              <strong>{plans}</strong> پلن ساخته‌ام
            </span>
          </span>
          {readyStamp ? (
            <span className="pf-passport__ready" aria-label="وضعیت: آماده به کار">
              آماده به کار
            </span>
          ) : null}
        </span>
        <span className="pf-passport__arrow" aria-hidden="true">
          ←
        </span>
      </Link>

      {/* Completion bar → badge (PR01: one next action) */}
      <CompletionBar completion={completion} />

      {/* PR01: open invites inline — no need to hunt through the menu */}
      {invites.length > 0 ? (
        <section className="pf-invites" aria-label="دعوت‌های باز">
          <div className="pf-invites__head">
            <h2>دعوت‌های باز</h2>
            <Link href="/invites" className="pf-invites__all">
              همهٔ دعوت‌نامه‌ها
              <span aria-hidden="true"> ←</span>
            </Link>
          </div>
          <ul className="pf-invites__list">
            {invites.slice(0, 3).map((inv) => (
              <li key={inv.id}>
                <Link href={`/invite/${inv.id}`} className="pf-invites__row">
                  <span className="pf-invites__title">{inv.title}</span>
                  <span className="pf-invites__meta">
                    {inv.usesCount.toLocaleString("fa-IR")}
                    {inv.maxUses !== null
                      ? ` از ${inv.maxUses.toLocaleString("fa-IR")}`
                      : ""}{" "}
                    استفاده
                  </span>
                  <span className="pf-invites__arrow" aria-hidden="true">
                    ←
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {invites.length > 3 ? (
            <p className="subtle pf-invites__more">
              {invites.length.toLocaleString("fa-IR")} دعوت باز داری؛ بقیه در صفحهٔ دعوت‌نامه‌ها
            </p>
          ) : null}
        </section>
      ) : null}

      {/* Four primary stat cards */}
      <ProfileStats stats={stats} />

      {/* PR11 — relations summary: friends, requests, groups, saved plans */}
      <section className="pf-relations" aria-label="روابط من">
        <div className="pf-invites__head">
          <h2>روابط من</h2>
          <Link href="/friends" className="pf-invites__all">
            همهٔ روابط
            <span aria-hidden="true"> ←</span>
          </Link>
        </div>
        <ul className="pf-relations__grid">
          <li>
            <Link href="/friends" className="pf-relations__card">
              <strong>{relations.friends.length.toLocaleString("fa-IR")}</strong>
              <span>دوست</span>
            </Link>
          </li>
          <li>
            <Link href="/friends" className="pf-relations__card">
              <strong>{relations.incomingRequests.length.toLocaleString("fa-IR")}</strong>
              <span>درخواست رسیده</span>
            </Link>
          </li>
          <li>
            <Link href="/friends" className="pf-relations__card">
              <strong>{relations.ownedGroups.length.toLocaleString("fa-IR")}</strong>
              <span>گروه تحت مدیریت</span>
            </Link>
          </li>
          <li>
            <Link href="/friends" className="pf-relations__card">
              <strong>{relations.savedItems.length.toLocaleString("fa-IR")}</strong>
              <span>پلن ذخیره‌شده</span>
            </Link>
          </li>
        </ul>
      </section>

      {/* Secondary sections */}
      <div className="pf-sections">
        <section id="interests" className="pf-section">
          <h2>شهر و علاقه‌ها</h2>
          <p className="subtle" style={{ margin: "0 0 var(--space-2)" }}>
            شهر و علاقه‌هایت را اینجا ذخیره کن تا پیشنهادها جلوتر بیایند؛ بدون GPS هم کار می‌کند
          </p>
          <LocationCard
            initialProvince={profile.provinceFa ?? ""}
            initialCity={profile.cityFa ?? ""}
          />
          <Interests />
        </section>

        <section className="pf-section">
          <h2>حساب</h2>
          <p className="subtle" style={{ margin: "0 0 var(--space-1)" }}>
            شناسهٔ کاربر
          </p>
          <p className="pf-section__id">{user.userId}</p>
          <div className="row" style={{ marginBlockStart: "var(--space-4)", flexWrap: "wrap" }}>
            <Link href="/passport" className="btn btn--soft btn--sm">
              گذرنامهٔ من
            </Link>
            <Link href="/plans" className="btn btn--soft btn--sm">
              پلن‌های من
            </Link>
            <LogoutButton />
          </div>
        </section>

        <section className="pf-section">
          <h2>حریم خصوصی</h2>
          <p className="subtle" style={{ margin: 0 }}>
            به‌صورت پیش‌فرض هیچ فید عمومی، دنبال‌کننده یا نمایش عمومی حضور وجود ندارد. هر فیلد
            پروفایل را می‌توانی جداگانه عمومی یا خصوصی کنی و حساب و داده‌هایت را هر زمان از بخش
            مدیریت داده حذف کنی. همهٔ این کنترل‌ها از همان دکمهٔ تنظیمات بالای صفحه در دسترس‌اند.
          </p>
        </section>
      </div>
    </div>
  );
}
