"use client";

import { useEffect, useRef } from "react";

export interface SheetOption {
  value: string;
  label: string;
}

interface FilterSheetProps {
  title: string;
  options: SheetOption[];
  activeValue: string | null;
  onSelect: (value: string | null) => void;
  onClose: () => void;
}

/**
 * Bottom sheet (brief §7) — lazily loaded via `next/dynamic` so its chunk is
 * only fetched the first time a filter is opened. Accessible: `role=dialog`,
 * `aria-modal`, Escape and overlay click to close, body scroll locked while
 * open. Options are rendered as chips with «همه» first (clears the filter).
 */
export default function FilterSheet({
  title,
  options,
  activeValue,
  onSelect,
  onClose,
}: FilterSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const pick = (value: string | null) => {
    onSelect(value);
    onClose();
  };

  return (
    <div className="sheet" role="presentation">
      <button
        type="button"
        className="sheet__backdrop"
        onClick={onClose}
        aria-label="بستن فیلتر"
        tabIndex={-1}
      />
      <div
        ref={panelRef}
        className="sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div className="sheet__header">
          <h2 className="sheet__title">{title}</h2>
          <button type="button" className="sheet__close" onClick={onClose} aria-label="بستن">
            ×
          </button>
        </div>

        <div className="sheet__options" role="group" aria-label={title}>
          <button
            type="button"
            className="sheet__chip"
            aria-pressed={activeValue === null}
            onClick={() => pick(null)}
          >
            همه
          </button>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              className="sheet__chip"
              aria-pressed={activeValue === o.value}
              onClick={() => pick(o.value)}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
