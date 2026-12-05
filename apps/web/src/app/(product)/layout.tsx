import "./app.css";
import { AppHeader } from "@/components/layout/app-header";
import { AppBottomNav } from "@/components/layout/app-nav";
import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * App surface layout (`app.planchie.com`).
 * Product chrome: app header + mobile bottom-nav. No marketing footer.
 */
export default async function ProductLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  return (
    <>
      <AppHeader />
      <main id="main" className="app-main">
        {children}
      </main>
      <AppBottomNav signedIn={!!user} />
    </>
  );
}
