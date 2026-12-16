"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  MOTION_STORAGE_KEY,
  parseMotionMode,
  resolveMotion,
  type MotionMode,
  type ResolvedMotion,
} from "@/lib/motion-preference";

interface MotionPreferenceValue {
  /** The user's explicit choice. */
  mode: MotionMode;
  /** What is actually applied right now. */
  resolved: ResolvedMotion;
  setMode: (mode: MotionMode) => void;
}

const MotionPreferenceContext = createContext<MotionPreferenceValue | null>(null);

function systemPrefersReduced(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readStoredMode(): MotionMode {
  if (typeof window === "undefined") return "system";
  try {
    return parseMotionMode(window.localStorage.getItem(MOTION_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function applyMotion(resolved: ResolvedMotion) {
  document.documentElement.setAttribute("data-motion", resolved);
}

/**
 * Motion preference provider (ST06). Default is "system" (follows the OS).
 * The no-flash script in <head> applies the attribute before first paint; this
 * provider syncs React state with it and reacts to OS changes live.
 */
export function MotionPreferenceProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<MotionMode>("system");
  const [resolved, setResolved] = useState<ResolvedMotion>("full");

  useEffect(() => {
    const stored = readStoredMode();
    const next = resolveMotion(stored, systemPrefersReduced());
    setModeState(stored);
    setResolved(next);
    applyMotion(next);
  }, []);

  useEffect(() => {
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      const next = resolveMotion("system", mq.matches);
      setResolved(next);
      applyMotion(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  const setMode = useCallback((next: MotionMode) => {
    setModeState(next);
    try {
      window.localStorage.setItem(MOTION_STORAGE_KEY, next);
    } catch {
      /* ignore persistence failure */
    }
    const resolvedNext = resolveMotion(next, systemPrefersReduced());
    setResolved(resolvedNext);
    applyMotion(resolvedNext);
  }, []);

  const value = useMemo<MotionPreferenceValue>(
    () => ({ mode, resolved, setMode }),
    [mode, resolved, setMode],
  );

  return (
    <MotionPreferenceContext.Provider value={value}>
      {children}
    </MotionPreferenceContext.Provider>
  );
}

export function useMotionPreference(): MotionPreferenceValue {
  const ctx = useContext(MotionPreferenceContext);
  if (!ctx) throw new Error("useMotionPreference must be used within <MotionPreferenceProvider>");
  return ctx;
}
