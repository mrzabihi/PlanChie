import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { loginHref } from "@/lib/config/redirect";
import { LogoutButton } from "./logout-button";
import { Interests } from "./interests";

export const metadata = { title: "پروفایل" };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref("/profile"));

  return (
    <div className="container">
      <header className="profile2__head">
        <span className="avatar avatar--lg" aria-hidden="true">
          {user.userId.slice(0, 1).toUpperCase()}
        </span>
        <div>
          <h1 className="profile2__name">پروفایل</h1>
          <p className="subtle" style={{ margin: 0 }}>
            حساب تو در پلن چیه؟
          </p>
        </div>
      </header>

      <div className="profile2__grid">
        <div className="stack">
          <Interests />

          <div className="profile2__section">
            <h2>حساب</h2>
            <p className="subtle" style={{ margin: "0 0 var(--space-1)" }}>
              شناسهٔ کاربر
            </p>
            <p className="profile2__id">{user.userId}</p>
            <div className="row" style={{ marginBlockStart: "var(--space-4)" }}>
              <Link href="/plans" className="btn btn--soft btn--sm">
                پلن‌های من
              </Link>
              <LogoutButton />
            </div>
          </div>
        </div>

        <aside className="stack">
          <div className="profile2__section">
            <h2>حریم خصوصی</h2>
            <p className="subtle" style={{ margin: 0 }}>
              به‌صورت پیش‌فرض هیچ فید عمومی، دنبال‌کننده یا نمایش عمومی حضور وجود ندارد. می‌توانی
              حساب و داده‌هایت را هر زمان حذف کنی.
            </p>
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
