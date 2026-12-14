import Link from "next/link";

/**
 * Four primary stat cards (PlanChie-Profile-PWA-SIMO-V2 §1). Each card is a
 * drill-down link to the surface that owns the data. 2×2 on mobile, 4-up on
 * desktop. Counts come from real read models — never fabricated.
 */
export interface ProfileStat {
  key: "experiences" | "plans" | "invites" | "messages";
  icon: string;
  label: string;
  value: number;
  href: string;
  /** Optional unread badge (messages). */
  badge?: number;
}

export function ProfileStats({ stats }: { stats: ProfileStat[] }) {
  return (
    <section className="pf-stats" aria-label="کارت‌های اصلی">
      {stats.map((s) => (
        <Link key={s.key} href={s.href} className="pf-stat">
          <span className="pf-stat__icon" aria-hidden="true">
            {s.icon}
          </span>
          <span className="pf-stat__value">
            {s.value}
            {s.badge && s.badge > 0 ? (
              <span className="pf-stat__badge" aria-label={`${s.badge} خوانده‌نشده`}>
                {s.badge > 99 ? "99+" : s.badge}
              </span>
            ) : null}
          </span>
          <span className="pf-stat__label">{s.label}</span>
        </Link>
      ))}
    </section>
  );
}
