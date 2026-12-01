import Link from "next/link";
import Image from "next/image";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { AppLink } from "./app-link";

/**
 * Landing header. Public marketing chrome — no session state, no app nav.
 * Internal links stay on the landing site; "ورود" and "شروع" go to the app
 * surface in a new tab (see <AppLink />).
 */
export function MarketingHeader() {
  return (
    <header className="site-header">
      <nav className="container site-header__inner" aria-label="ناوبری لندینگ">
        <Link href="/" className="brand" aria-label="پلن چیه؟ — خانه">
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

        <div className="site-header__links">
          <Link href="/#worlds" className="nav-link">
            جهان‌ها
          </Link>
          <Link href="/#plan" className="nav-link">
            چطور کار می‌کند
          </Link>
          <Link href="/#faq" className="nav-link">
            پرسش‌ها
          </Link>
        </div>

        <div className="site-header__actions">
          <ThemeToggle />
          <AppLink path="/auth" className="btn btn--sm btn--ghost" showExternalHint={false}>
            ورود
          </AppLink>
          <AppLink path="/home" className="btn btn--sm" showExternalHint={false}>
            شروع
          </AppLink>
        </div>
      </nav>
    </header>
  );
}
