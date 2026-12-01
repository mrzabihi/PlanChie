"use client";

import { useTheme, type ThemeMode } from "./theme-provider";

const LABEL: Record<ThemeMode, string> = {
  day: "روز",
  night: "شب",
  system: "سیستم",
};

const ICON: Record<ThemeMode, string> = {
  day: "☀",
  night: "☾",
  system: "◐",
};

/**
 * Cycles Day → Night → System. Accessible: a real button with an aria-label
 * that states the current mode and what the next press will do.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { mode, cycle } = useTheme();
  const next: ThemeMode = mode === "day" ? "night" : mode === "night" ? "system" : "day";

  return (
    <button
      type="button"
      onClick={cycle}
      className={`theme-toggle ${className}`.trim()}
      aria-label={`حالت نمایش: ${LABEL[mode]}. تغییر به ${LABEL[next]}`}
      title={`حالت نمایش: ${LABEL[mode]}`}
    >
      <span aria-hidden="true" className="theme-toggle__icon">
        {ICON[mode]}
      </span>
      <span className="theme-toggle__label">{LABEL[mode]}</span>
    </button>
  );
}
