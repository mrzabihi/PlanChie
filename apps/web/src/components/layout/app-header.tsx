import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { loginHref } from "@/lib/config/redirect";

/**
 * App header. Server component — reads the session server-side.
 * Guest browsing works: primary links are always visible; auth-only links
 * appear when logged in. On small screens the nav collapses into the
 * bottom navigation bar (see <BottomNav />).
 */
export async function AppHeader() {
  const user = await getCurrentUser();

  return (
    <header className="site-header">
      <nav className="container site-header__inner" aria-label="ناوبری اصلی">
        <Link href="/home" className="brand" aria-label="پلن چیه؟ — خانه">
          <Image
            src="/brand/logo-mark.png"
            alt=""
            width={36}
            height={36}
            className="brand__mark"
            priority
          />
          <span className="brand__name">پلن چیه؟</span>
        </Link>

        <div className="site-header__links">
          <Link href="/discover" className="nav-link">
            کشف
          </Link>
          <Link href="/groups" className="nav-link">
            گروه‌ها
          </Link>
          {user ? (
            <>
              <Link href="/plans" className="nav-link">
                پلن‌های من
              </Link>
              <Link href="/plans/new" className="btn btn--sm">
                ساخت پلن
              </Link>
            </>
          ) : (
            <Link href={loginHref()} className="btn btn--sm">
              ورود
            </Link>
          )}
        </div>

        <div className="site-header__actions">
          <ThemeToggle />
          {user ? (
            <Link href="/profile" className="avatar avatar--sm" aria-label="پروفایل من">
              {user.userId.slice(0, 1).toUpperCase()}
            </Link>
          ) : null}
        </div>
      </nav>
    </header>
  );
}
