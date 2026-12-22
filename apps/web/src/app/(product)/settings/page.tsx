import { redirect } from "next/navigation";
import { getAccountIdentity, getUserProfile } from "@planchie/core";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { getBreadcrumbs } from "@/lib/breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { SettingsClient } from "./settings-client";

export const metadata = { title: "تنظیمات" };
export const dynamic = "force-dynamic";

/**
 * Settings — a real, grouped settings surface.
 *
 * Every control here is wired to a capability that actually exists:
 *   • حساب و مشخصات  → updateUserProfile (server action, persisted)
 *   • ظاهر و تم      → theme + motion providers (persisted in localStorage)
 *   • علاقه‌مندی‌ها   → interest picker (persisted, feeds the recommender)
 *   • اعلان‌ها        → notification channel/category/quiet-hours preferences
 *   • حریم خصوصی     → per-field profile visibility (server-enforced gate)
 *   • امنیت و نشست   → active sessions + logout (real session clear)
 *   • مدیریت داده    → data export + account deletion (fresh-auth gated)
 *
 * Sections whose backend does not exist yet are NOT rendered as dead toggles.
 * They are listed honestly as «به‌زودی» with the reason, so the page never
 * pretends a control works when it does not.
 */
export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/settings"));

  const [account, profile] = await Promise.all([
    Promise.resolve(getAccountIdentity(user.userId)),
    Promise.resolve(getUserProfile(user.userId)),
  ]);

  const breadcrumbs = getBreadcrumbs("/settings");

  return (
    <div className="container container--narrow">
      <Breadcrumbs items={breadcrumbs} />
      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">تنظیمات</h1>
          <p className="page-head__lead">حساب، ظاهر و حریم خصوصی‌ات را از همین‌جا مدیریت کن</p>
        </div>
      </header>

      <SettingsClient
        displayName={account?.displayName ?? null}
        email={account?.email ?? null}
        role={account?.role ?? "user"}
        profile={{
          firstNameFa: profile.firstNameFa,
          lastNameFa: profile.lastNameFa,
          cityFa: profile.cityFa,
          bio: profile.bio,
          updatedAt: profile.updatedAt,
        }}
      />
    </div>
  );
}
