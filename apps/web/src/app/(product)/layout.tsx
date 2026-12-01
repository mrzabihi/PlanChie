import { AppHeader } from "@/components/layout/app-header";
import { BottomNav } from "@/components/layout/bottom-nav";

/**
 * App surface layout (`app.planchie.com`).
 * Product chrome: app header + mobile bottom-nav. No marketing footer.
 */
export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader />
      <main id="main" className="app-main">
        {children}
      </main>
      <BottomNav />
    </>
  );
}
