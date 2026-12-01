"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type ThemeMode = "day" | "night" | "system";
type ResolvedTheme = "day" | "night";

const STORAGE_KEY = "planchie-theme";

interface ThemeContextValue {
  /** The user's explicit choice. */
  mode: ThemeMode;
  /** What is actually painted right now. */
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
  /** Cycle day → night → system → day. */
  cycle: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function systemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "day";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "day";
}

function readStoredMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "day" || stored === "night" || stored === "system") return stored;
  } catch {
    /* localStorage may be unavailable (private mode) — fall through */
  }
  return "system";
}

function applyTheme(resolved: ResolvedTheme) {
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.style.colorScheme = resolved === "night" ? "dark" : "light";
}

/**
 * Theme provider. Default is "system" (follows the OS, no auto sunset switching).
 * The user can pin Day or Night; the choice persists in localStorage.
 * The no-flash script in <head> applies the theme before first paint.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("system");
  const [resolved, setResolved] = useState<ResolvedTheme>("day");

  // Sync React state with what the no-flash script already applied.
  useEffect(() => {
    const stored = readStoredMode();
    const next = stored === "system" ? systemTheme() : stored;
    setModeState(stored);
    setResolved(next);
    applyTheme(next);
  }, []);

  // When following the system, react to OS theme changes live.
  useEffect(() => {
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const next = systemTheme();
      setResolved(next);
      applyTheme(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore persistence failure */
    }
    const resolvedNext = next === "system" ? systemTheme() : next;
    setResolved(resolvedNext);
    applyTheme(resolvedNext);
  }, []);

  const cycle = useCallback(() => {
    setMode(mode === "day" ? "night" : mode === "night" ? "system" : "day");
  }, [mode, setMode]);

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, resolved, setMode, cycle }),
    [mode, resolved, setMode, cycle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within <ThemeProvider>");
  return ctx;
}
