import type { ReactNode } from "react";
import styles from "./visual.module.css";

/**
 * StatCard — a KPI tile (Aceternity "Stats" pattern). Label, value, optional
 * hint. Used in bento layouts on home and admin dashboards. Values must come
 * from real data — never fabricated.
 */
export function StatCard({
  label,
  value,
  hint,
  className = "",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={`${styles.stat} ${className}`.trim()}>
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.statValue}>{value}</span>
      {hint && <span className={styles.statHint}>{hint}</span>}
    </div>
  );
}
