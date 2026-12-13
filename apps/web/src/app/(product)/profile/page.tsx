import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getAccountIdentity, getUserProfile, listMyInvites } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { buildPassportProfile } from "@/lib/passport/build-profile";
import { computeProfileCompletion } from "@/lib/profile/completion";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { LogoutButton } from "./logout-button";
import { DeleteAccountButton } from "./delete-account-button";
import { Interests } from "./interests";
import { IdentityForm } from "./identity-form";
import { ProfileAvatar } from "./profile-avatar";

export const metadata = { title: "زندگی من" };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/profile"));

  const [account, profile, passport, invites] = await Promise.all([
    Promise.resolve(getAccountIdentity(user.userId)),
    Promise.resolve(getUserProfile(user.userId)),
    buildPassportProfile(user.userId),
    listMyInvites(user.userId),
  ]);

  const displayName = profile.firstNameFa ?? account?.displayName ?? "";
  const initial = profile.firstNameFa?.slice(0, 1) || account?.displayName?.slice(0, 1) || "پ";
  const breadcrumbs = getBreadcrumbs("/profile");

  const completion = computeProfileCompletion(profile);
  const experiences = passport.completed ?? 0;
  const plans = passport.created ?? 0;
  const openInvites = invites.length;

  // Contextual primary action — never a fabricated «demo» label.
  const cta =
    completion.percent < 100
      ? { href: "#identity", label: "پروفایلت را کامل کن" }
      : plans === 0
        ? { href: "/plans/new", label: "اولین پلن را بساز" }
        : { href: "/plans", label: "پلن‌هایت را مدیریت کن" };

  return (
    <div className="container">
      <Breadcrumbs items={breadcrumbs} />

      <header className="profile2__head">
        <ProfileAvatar avatarUrl={profile.avatarUrl} initial={initial} />
        <div>
          <h1 className="profile2__name">{displayName || "پروفایل"}</h1>
          <p className="subtle" style={{ margin: 0 }}>
            {displayName ? "خوش آمدی؛ این داشبورد زندگی توست" : "پروفایلت را کامل کن تا شروع کنیم"}
          </p>
        </div>
      </header>

      <section className="profile-dash" aria-label="خلاصهٔ حساب">
        <div className="profile-dash__progress">
          <div className="profile-dash__progress-head">
            <span>تکمیل پروفایل</span>
            <strong>{completion.percent}٪</strong>
          </div>
          <div
            className="profile-dash__bar"
            role="progressbar"
            aria-valuenow={completion.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`پروفایل ${completion.percent} درصد کامل شده`}
          >
            <span style={{ width: `${completion.percent}%` }} />
          </div>
          <p className="subtle" style={{ margin: "var(--space-1) 0 0" }}>
            {completion.percent < 100
              ? `${completion.filled} از ${completion.total} کامل شد، ${completion.missingLabels.join("، ")} مانده`
              : "همه‌چیز کامل است، آفرین"}
          </p>
        </div>

        <div className="profile-dash__stats">
          <Link href="/passport" className="profile-dash__stat">
            <strong>{experiences}</strong>
            <span>تجربهٔ تکمیل‌شده</span>
          </Link>
          <Link href="/plans" className="profile-dash__stat">
            <strong>{plans}</strong>
            <span>پلن ساخته‌ام</span>
          </Link>
          <Link href="/invites" className="profile-dash__stat">
            <strong>{openInvites}</strong>
            <span>دعوتنامهٔ فعال</span>
          </Link>
        </div>

        <div className="profile-dash__actions">
          <Link href={cta.href} className="btn btn--primary btn--sm">
            {cta.label}
          </Link>
          <Link href="/settings" className="btn btn--soft btn--sm">
            تنظیمات
          </Link>
          <Link href="/passport" className="btn btn--soft btn--sm">
            گذرنامه
          </Link>
        </div>
      </section>

      <div className="profile2__grid">
        <div className="stack">
          <div id="identity" className="profile2__section">
            <h2>اطلاعات هویتی</h2>
            <p className="subtle" style={{ margin: "0 0 var(--space-2)" }}>
              این اطلاعات فقط برای خودت است؛ گذرنامهٔ تجربه‌ها از همین داده‌ها استفاده می‌کند.
            </p>
            <IdentityForm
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
                avatarUrl: profile.avatarUrl,
                hasNationalId: Boolean(profile.nationalIdEnc),
                email: account?.email ?? null,
                mobileLabel: null,
              }}
            />
          </div>

          <div id="interests" className="profile2__section">
            <Interests />
          </div>

          <div className="profile2__section">
            <h2>حساب</h2>
            <p className="subtle" style={{ margin: "0 0 var(--space-1)" }}>
              شناسهٔ کاربر
            </p>
            <p className="profile2__id">{user.userId}</p>
            <div className="row" style={{ marginBlockStart: "var(--space-4)", flexWrap: "wrap" }}>
              <Link href="/passport" className="btn btn--soft btn--sm">
                گذرنامهٔ من
              </Link>
              <Link href="/plans" className="btn btn--soft btn--sm">
                پلن‌های من
              </Link>
              <LogoutButton />
            </div>
          </div>
        </div>

        <aside className="stack">
          <Link
            href="/passport"
            className="passport-summary"
            aria-label="مشاهدهٔ گذرنامهٔ من"
            style={{ textDecoration: "none" }}
          >
            <span className="passport-summary__thumb">
              <Image src="/planchie-v2/passport-cover.webp" alt="" width={64} height={85} />
            </span>
            <span className="passport-summary__body">
              <strong style={{ color: "var(--color-text)" }}>گذرنامهٔ من</strong>
              <span className="passport-summary__counts">
                <span>
                  <strong>{experiences}</strong> تجربه
                </span>
                <span>
                  <strong>{plans}</strong> پلن ساخته‌ام
                </span>
              </span>
            </span>
          </Link>

          <div className="profile2__section">
            <h2>حریم خصوصی</h2>
            <p className="subtle" style={{ margin: "0 0 var(--space-3)" }}>
              به‌صورت پیش‌فرض هیچ فید عمومی، دنبال‌کننده یا نمایش عمومی حضور وجود ندارد. می‌توانی
              حساب و داده‌هایت را هر زمان حذف کنی.
            </p>
            <DeleteAccountButton />
          </div>
          <div className="ad-slot" role="complementary" aria-label="فضای تبلیغاتی">
            <span className="ad-slot__label">تبلیغ</span>
            فضای تبلیغاتی
          </div>
        </aside>
      </div>
    </div>
  );
}
