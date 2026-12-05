import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { loginHref } from "@/lib/config/redirect";
import { AppNavLinks } from "./app-nav";
import { UserMenu } from "./user-menu";
import { IconPlus } from "@/components/ui/icons";

/**
 * App header. Server component — reads the session server-side.
 * Guest browsing works: primary links are always visible; auth-only links
 * appear when logged in. On small screens the nav collapses into the
 * bottom navigation bar (see <AppBottomNav />).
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
            width={22}
            height={36}
            className="brand__mark"
            priority
          />
          <span className="brand__name">پلن چیه؟</span>
        </Link>

        <AppNavLinks signedIn={!!user} />

        <div className="site-header__actions">
          <ThemeToggle />
          {user ? (
            <>
              <Link href="/plans/new" className="btn btn--sm app-header__cta">
                <IconPlus size={17} />
                <span>ساخت پلن</span>
              </Link>
              <UserMenu initial={user.userId.slice(0, 1).toUpperCase()} />
            </>
          ) : (
            <Link href={loginHref()} className="btn btn--sm">
              ورود
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
