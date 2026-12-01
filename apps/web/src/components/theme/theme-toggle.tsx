"use client";

import { useTheme } from "./theme-provider";

/**
 * Icon-only Light/Dark toggle. A real button with a Persian aria-label, clear
 * focus, and keyboard support. The icon morphs (sun ⇄ moon) with a short,
 * reduced-motion-aware transition. The choice persists via the theme provider.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { resolved, setMode } = useTheme();
  const isNight = resolved === "night";
  const next = isNight ? "روشن" : "تاریک";

  return (
    <button
      type="button"
      onClick={() => setMode(isNight ? "day" : "night")}
      className={`theme-toggle theme-toggle--icon ${className}`.trim()}
      aria-label={`تغییر تم به حالت ${next}`}
      aria-pressed={isNight}
      title={`تغییر تم به حالت ${next}`}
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
