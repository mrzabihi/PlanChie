import type { ReactNode } from "react";
import styles from "./visual.module.css";

/**
 * Spotlight — a soft radial glow behind content (Aceternity "Spotlight" pattern,
 * reimplemented in plain CSS). Purely decorative; the glow is `aria-hidden` and
 * never carries meaning. Respects reduced motion (the drift stops).
 */
export function Spotlight({
  children,
  className = "",
  x = 50,
  y = 30,
}: {
  children: ReactNode;
  className?: string;
  /** Glow centre as a percentage of the box (0–100). */
  x?: number;
  y?: number;
}) {
  return (
    <div
      className={`${styles.spotlight} ${className}`.trim()}
      style={{ "--spot-x": `${x}%`, "--spot-y": `${y}%` } as React.CSSProperties}
    >
      {children}
    </div>
  );
}
