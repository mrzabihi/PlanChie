"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Shared details drawer for admin list rows.
 *
 * One record without leaving the list: a right-anchored panel (RTL) with a
 * copyable id, a definition list of fields, optional tabs, and a footer for
 * permitted actions. Escape closes it and focus returns to the trigger.
 *
 * The drawer is presentational — the caller decides which fields are visible
 * and which actions are permitted. It never fetches on its own; a tab that
 * needs lazy data passes a `renderTab` that owns its own fetch.
 */
export interface DrawerField {
  label: string;
  value: ReactNode;
  /** Render the value in a monospace, LTR-isolated span (ids, handles, URLs). */
  mono?: boolean;
}

export interface DrawerTab {
  id: string;
  label: string;
  content: ReactNode;
}

export function DetailsDrawer({
  title,
  subtitle,
  id,
  fields,
  tabs,
  footer,
  onClose,
  ariaLabel,
}: {
  title: string;
  subtitle?: string;
  /** Copyable record id shown at the top of the summary. */
  id?: string;
  fields: DrawerField[];
  tabs?: DrawerTab[];
  footer?: ReactNode;
  onClose: () => void;
  ariaLabel?: string;
}) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const triggerRef = useRef<Element | null>(null);

  useEffect(() => {
    triggerRef.current = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const t = triggerRef.current;
      if (t instanceof HTMLElement) t.focus();
    };
  }, [onClose]);

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="drawer">
        <div className="drawer__head">
          <div>
            <h2 className="drawer__title">{title}</h2>
            {subtitle ? (
              <p className="drawer__sub" dir="ltr">
                {subtitle}
              </p>
            ) : null}
          </div>
          <button
            ref={closeRef}
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={onClose}
          >
            بستن
          </button>
        </div>

        <div className="drawer__body">
          {id ? (
            <dl className="dl" style={{ marginBottom: 16 }}>
              <dt>شناسه</dt>
              <dd>
                <CopyId value={id} />
              </dd>
            </dl>
          ) : null}

          <dl className="dl">
            {fields.map((f) => (
              <div key={f.label} style={{ display: "contents" }}>
                <dt>{f.label}</dt>
                <dd className={f.mono ? "mono" : undefined} dir={f.mono ? "ltr" : undefined}>
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>

          {tabs && tabs.length > 0 ? (
            <div style={{ marginTop: 20 }}>
              {tabs.map((t) => (
                <section key={t.id} aria-label={t.label} style={{ marginBottom: 16 }}>
                  <h3 style={{ fontSize: "var(--text-sm)", fontWeight: 700, margin: "0 0 8px" }}>
                    {t.label}
                  </h3>
                  {t.content}
                </section>
              ))}
            </div>
          ) : null}
        </div>

        {footer ? <div className="drawer__foot">{footer}</div> : null}
      </aside>
    </div>
  );
}

/** Copyable id chip — the id is always selectable even if the clipboard fails. */
export function CopyId({ value }: { value: string }) {
  return (
    <button
      type="button"
      className="copy-id"
      onClick={() => {
        void navigator.clipboard?.writeText(value).catch(() => {});
      }}
      title="کپی شناسه"
    >
      {value}
      <span aria-hidden="true">⧉</span>
    </button>
  );
}
