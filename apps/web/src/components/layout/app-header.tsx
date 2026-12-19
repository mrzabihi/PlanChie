import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { loginHref } from "@/lib/config/redirect";
import { getHeaderAvatar } from "@/lib/profile/header-avatar";
import { UserMenu } from "./user-menu";

/**
 * App header — mobile/tablet top bar only.
 *
 * On wide screens (≥768px) the desktop sidebar (<AppSidebar />) is the sole
 * chrome, so this header is hidden there. On phones it shows the brand plus
 * theme toggle and account; the destinations live in the bottom navigation
 * bar (see <AppBottomNav />).
 */
export async function AppHeader() {
  const user = await getCurrentUser();
  const avatar = user ? await getHeaderAvatar(user.userId) : null;

  return (
    <header className="site-header app-header">
      <nav className="container site-header__inner" aria-label="ناوبری اصلی">
        <div className="brand">
          <Link href="/home" className="brand__home" aria-label="پلن‌چیه؟ — خانه">
            <Image
              src="/brand/logo-mark.png"
              alt=""
              width={22}
              height={36}
              className="brand__mark"
              priority
            />
            <Image
              src="/brand/logo-mark-night.png"
              alt=""
              width={22}
              height={36}
              className="brand__mark brand__mark--night"
            />
          </Link>
          <span className="brand__name">پلن‌چیه؟</span>
        </div>

        <div className="site-header__actions">
          <ThemeToggle />
          {user ? (
            <UserMenu
              initial={user.userId.slice(0, 1).toUpperCase()}
              avatarUrl={avatar?.avatarUrl ?? null}
              name={avatar?.name ?? ""}
            />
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
