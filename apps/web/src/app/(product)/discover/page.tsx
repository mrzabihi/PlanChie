import { DiscoverClient } from "./discover-client";

export const metadata = { title: "کشف تجربه‌ها" };

/**
 * Discover — guest-accessible (no signup required).
 * R1: renders a clearly-labeled sample catalog with client-side filters.
 * Real discovery + the 3-layer recommender arrive in R3.
 */
export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ world?: string }>;
}) {
  const { world } = await searchParams;

  return (
    <div className="container">
      <header className="page-head">
        <div className="page-head__text">
          <span className="eyebrow">کشف</span>
          <h1 className="page-head__title">کشف تجربه‌ها</h1>
          <p className="page-head__lead">
            بین هفت جهان تجربه بگرد. بدون ثبت‌نام هم می‌توانی ببینی — برای ساختن پلن یا خرید وارد شو.
          </p>
        </div>
      </header>

      <DiscoverClient initialWorld={world} />
    </div>
  );
}
