/**
 * Motion preference (ST06) — pure, dependency-free helpers shared by the
 * no-flash inline script, the client provider, and the settings UI.
 *
 * The user can follow the OS (`system`), force reduced motion (`reduce`), or
 * force full motion (`full`). The resolved value is written to
 * `<html data-motion="reduce|full">` before first paint so CSS and the
 * passport book never flash an animated state.
 */

export type MotionMode = "system" | "reduce" | "full";
export type ResolvedMotion = "reduce" | "full";

export const MOTION_STORAGE_KEY = "planchie-motion";

/** Parse a stored value; anything unknown falls back to `system`. */
export function parseMotionMode(raw: string | null | undefined): MotionMode {
  return raw === "reduce" || raw === "full" || raw === "system" ? raw : "system";
}

/** Resolve the user's choice against the OS `prefers-reduced-motion` flag. */
export function resolveMotion(
  mode: MotionMode,
  systemPrefersReduced: boolean,
): ResolvedMotion {
  if (mode === "reduce") return "reduce";
  if (mode === "full") return "full";
  return systemPrefersReduced ? "reduce" : "full";
}

/** The passport book switches to its readable, stacked simple layout. */
export function isSimpleBook(resolved: ResolvedMotion): boolean {
  return resolved === "reduce";
}
