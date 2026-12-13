import type { ReactNode } from "react";
import styles from "./visual.module.css";

/**
 * BentoGrid — a 12-column responsive grid (Aceternity "Bento Grid" pattern).
 * Cells span 12 on mobile and their `span` on ≥641px. RTL-safe (grid flows with
 * the document direction).
 */
export function BentoGrid({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`${styles.bento} ${className}`.trim()}>{children}</div>;
}

export function BentoCell({
  children,
  span = 12,
  className = "",
}: {
  children: ReactNode;
  /** Column span on ≥641px: 3, 4, 6, 8, or 12. */
  span?: 3 | 4 | 6 | 8 | 12;
  className?: string;
}) {
  return (
    <div className={`${styles.bentoCell} ${className}`.trim()} data-span={span}>
      {children}
    </div>
  );
}
