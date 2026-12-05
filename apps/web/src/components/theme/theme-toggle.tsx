"use client";

import { useEffect, useState } from "react";
import { useTheme } from "./theme-provider";

/**
 * Icon-only Light/Dark toggle. A real button with a Persian aria-label, clear
 * focus, and keyboard support. The icon morphs (sun ⇄ moon) with a short,
 * reduced-motion-aware transition. The choice persists via the theme provider.
 *
 * The accessible label depends on the *resolved* theme, which the provider only
 * knows after mount (it reads localStorage in an effect). To keep SSR and the
 * first client render identical, we render a neutral label until mounted, then
 * swap to the precise one — no hydration mismatch, no lost semantics.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolved, setMode } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isNight = resolved === "night";
  const next = isNight ? "روشن" : "تاریک";
  const label = mounted ? `تغییر تم به حالت ${next}` : "تغییر تم روشن و تاریک";

  return (
    <button
      type="button"
      onClick={() => setMode(isNight ? "day" : "night")}
      className={`theme-toggle theme-toggle--icon ${className}`.trim()}
      aria-label={label}
      aria-pressed={mounted ? isNight : undefined}
      title={label}
    >
      <span className="theme-toggle__glyph" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" className="theme-toggle__sun">
          <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        <svg viewBox="0 0 24 24" fill="none" className="theme-toggle__moon">
          <path
            d="M20 14.5A8 8 0 1 1 9.5 4a6.4 6.4 0 0 0 10.5 10.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </button>
  );
}
