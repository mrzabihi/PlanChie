import Link from "next/link";
import Image from "next/image";
import { Glass } from "glisse";
import { getCurrentUser } from "@/lib/auth/current-user";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { loginHref } from "@/lib/config/redirect";
import { getHeaderAvatar } from "@/lib/profile/header-avatar";
import { AppSidebarNav } from "./app-nav";
import { UserMenu } from "./user-menu";

/**
 * Desktop app sidebar — a liquid-glass rail that replaces the top toolbar on
 * wide screens. It is the single chrome for desktop: brand, the four-group
 * destination list (امروز / برنامه‌ها / زندگی من / بیشتر — with «ساخت پلن» and
 * «ساخت گروه» leading برنامه‌ها), and account/theme in the footer. On mobile
 * the sidebar is hidden and the top header + bottom nav take over.
 *
 * Server component — reads the session server-side.
 */
export async function AppSidebar() {
  const user = await getCurrentUser();
  const avatar = user ? await getHeaderAvatar(user.userId) : null;

  return (
    <aside className="app-sidebar" aria-label="سایدبار برنامه">
      <Glass className="app-sidebar__glass" />
      <div className="app-sidebar__brand">
        <Link href="/home" className="app-sidebar__brand-home" aria-label="پلن‌چیه؟ — خانه">
          <Image
            src="/brand/logo-mark.png"
            alt=""
            width={26}
            height={42}
            className="brand__mark"
            priority
          />
          <Image
            src="/brand/logo-mark-night.png"
            alt=""
            width={26}
            height={42}
            className="brand__mark brand__mark--night"
          />
        </Link>
        <span className="app-sidebar__brand-name">پلن‌چیه؟</span>
      </div>

      <AppSidebarNav signedIn={!!user} />

      <div className="app-sidebar__foot">
        <ThemeToggle />
        {user ? (
          <UserMenu
            initial={user.userId.slice(0, 1).toUpperCase()}
            avatarUrl={avatar?.avatarUrl ?? null}
            name={avatar?.name ?? ""}
          />
        ) : (
          <Link href={loginHref()} className="btn btn--sm app-sidebar__login">
            ورود
          </Link>
        )}
      </div>
    </aside>
  );
}
