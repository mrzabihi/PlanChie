import "glisse/styles.css";
import "./app.css";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppBottomNav } from "@/components/layout/app-nav";
import { SessionGuard } from "@/components/auth/session-guard";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * App surface layout (`app.planchie.com`).
 * Product chrome: desktop sidebar + mobile top header + mobile bottom nav.
 * No marketing footer.
 */
export default async function ProductLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <>
      <div className="app-shell">
        <AppSidebar />
        <div className="app-shell__body">
          <AppHeader />
          <main id="main" className="app-main">
            {children}
          </main>
        </div>
      </div>
      <AppBottomNav signedIn={!!user} />
      <SessionGuard />
    </>
  );
}
