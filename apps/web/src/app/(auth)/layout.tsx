import Link from "next/link";
import Image from "next/image";

/**
 * Auth surface layout (`app.planchie.com/auth`).
 * Minimal, focused chrome — no app nav, no marketing footer — so the login
 * flow has no distractions. A small brand link returns to the app home.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="site-header">
        <nav className="container site-header__inner" aria-label="ناوبری احراز هویت">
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
        </nav>
      </header>
      <main id="main" className="app-main">
        {children}
      </main>
    </>
  );
}
