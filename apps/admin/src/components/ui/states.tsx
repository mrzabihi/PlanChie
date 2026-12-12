import type { ReactNode } from "react";

/** Honest empty state — used when a real source has no rows yet. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon" aria-hidden="true">
        ◌
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div style={{ marginTop: 16 }}>{action}</div>}
    </div>
  );
}

/** Honest error/notice state — used when the data bridge is unavailable. */
export function Notice({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "warn" | "danger";
  children: ReactNode;
}) {
  const cls = tone === "neutral" ? "notice" : `notice notice--${tone}`;
  return <div className={cls}>{children}</div>;
}
