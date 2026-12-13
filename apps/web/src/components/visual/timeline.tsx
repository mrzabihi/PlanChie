import type { ReactNode } from "react";
import styles from "./visual.module.css";

export interface TimelineEntry {
  id: string;
  title: string;
  meta?: string;
  body?: ReactNode;
}

/**
 * Timeline — a vertical, RTL-safe event list (Aceternity "Timeline" pattern).
 * Used for plan lifecycle and passport history. Static CSS; no motion needed.
 */
export function Timeline({
  entries,
  className = "",
}: {
  entries: TimelineEntry[];
  className?: string;
}) {
  return (
    <ol className={`${styles.timeline} ${className}`.trim()}>
      {entries.map((e) => (
        <li key={e.id} className={styles.timelineItem}>
          <div className={styles.emptyTitle} style={{ fontSize: "var(--text-base)" }}>
            {e.title}
          </div>
          {e.meta && <div className={styles.statHint}>{e.meta}</div>}
          {e.body && <div style={{ marginBlockStart: "var(--space-1)" }}>{e.body}</div>}
        </li>
      ))}
    </ol>
  );
}
