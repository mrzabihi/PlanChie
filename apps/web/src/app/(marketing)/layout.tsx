import { MarketingHeader } from "@/components/layout/marketing-header";
import { MarketingFooter } from "@/components/layout/marketing-footer";
import "./landing.css";

/**
 * Landing surface layout (`planchie.com`).
 * Public marketing chrome: marketing header + footer, no app bottom-nav.
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <MarketingHeader />
      <main id="main" className="app-main">
        {children}
      </main>
      <MarketingFooter />
    </>
  );
}
