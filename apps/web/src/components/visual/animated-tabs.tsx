"use client";

import { useLayoutEffect, useRef, useState } from "react";
import styles from "./visual.module.css";

export interface TabItem {
  id: string;
  label: string;
}

/**
 * AnimatedTabs — a segmented control with a sliding indicator (Aceternity
 * "Animated Tabs" pattern). Fully keyboard-accessible (arrow keys, Home/End),
 * RTL-safe (the indicator uses logical `inset-inline-start`). Reduced motion
 * makes the indicator jump instantly.
 */
export function AnimatedTabs({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [indicator, setIndicator] = useState<{ start: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const active = list.querySelector<HTMLButtonElement>(`[data-tab-id="${value}"]`);
    if (!active) return;
    // Use offsetLeft/offsetWidth relative to the list; in RTL offsetLeft is still
    // measured from the list's left edge, which matches `inset-inline-start`
    // only in LTR. We compute from the right edge for RTL.
    const rtl = getComputedStyle(list).direction === "rtl";
    const start = rtl
      ? list.clientWidth - (active.offsetLeft + active.offsetWidth)
      : active.offsetLeft;
    setIndicator({ start, width: active.offsetWidth });
  }, [value, items]);

  function onKeyDown(e: React.KeyboardEvent) {
    const idx = items.findIndex((t) => t.id === value);
    if (idx < 0) return;
    let next = idx;
    if (e.key === "ArrowRight") next = Math.min(items.length - 1, idx + 1);
    else if (e.key === "ArrowLeft") next = Math.max(0, idx - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else return;
    e.preventDefault();
    const target = items[next];
    if (target) onChange(target.id);
  }

  return (
    <div
      ref={listRef}
      className={styles.tabs}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
    >
      {indicator && (
        <span
          className={styles.tabIndicator}
          aria-hidden="true"
          style={{ insetInlineStart: `${indicator.start}px`, width: `${indicator.width}px` }}
        />
      )}
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          data-tab-id={t.id}
          aria-selected={t.id === value}
          tabIndex={t.id === value ? 0 : -1}
          className={styles.tab}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
