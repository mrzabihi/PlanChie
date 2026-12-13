import type { ReactNode } from "react";
import styles from "./visual.module.css";

/**
 * EmptyState — a guided empty state (Aceternity "Empty State" pattern). Gives
 * the user a reason and a next step instead of a dead end. The icon is
 * decorative; the title and body carry the meaning.
 */
export function EmptyState({
  icon = "✦",
  title,
  body,
  action,
  className = "",
}: {
  icon?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`${styles.empty} ${className}`.trim()}>
      <span className={styles.emptyIcon} aria-hidden="true">
        {icon}
      </span>
      <span className={styles.emptyTitle}>{title}</span>
      {body && <span className={styles.emptyBody}>{body}</span>}
      {action}
    </div>
  );
}
