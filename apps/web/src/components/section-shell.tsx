import Link from "next/link";
import type { ComponentType } from "react";

/**
 * Honest placeholder for a destination whose shell exists in the navigation
 * but whose full feature ships in a later phase. It renders a clean, branded
 * empty state — never fake data and never a «نمونه/دمو» label. Each page this
 * backs is replaced by the real feature as it lands.
 */
export function SectionShell({
  icon: Icon,
  title,
  description,
}: {
  icon: ComponentType<{ size?: number; className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="container container--narrow">
      <header className="page-head">
        <div className="page-head__text">
          <h1 className="page-head__title">{title}</h1>
        </div>
      </header>

      <div className="glass section-shell__card">
        <span className="section-shell__icon" aria-hidden="true">
          <Icon size={28} />
        </span>
        <p className="section-shell__text">{description}</p>
        <Link href="/home" className="btn btn--ghost btn--sm">
          بازگشت به خانه
        </Link>
      </div>
    </div>
  );
}
