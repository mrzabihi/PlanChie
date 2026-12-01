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
    <div className="container section">
      <header className="app-hero glass glass--2 glass-edge">
        <span className="eyebrow">کشف</span>
        <h1 className="app-hero__title">کشف تجربه‌ها</h1>
        <p className="lead">
          بین هفت جهان تجربه بگرد. بدون ثبت‌نام هم می‌توانی ببینی — برای ساختن پلن یا خرید وارد شو.
        </p>
      </header>

      <div className="sample-banner" role="note">
        <span className="badge badge--info">نمونه</span>
        <span className="subtle">
          این فهرست داده‌ی نمایشی است. تجربه‌های واقعی پس از راه‌اندازی میزبان‌ها اضافه می‌شوند.
        </span>
      </div>

      <DiscoverClient initialWorld={world} />
    </div>
  );
}
