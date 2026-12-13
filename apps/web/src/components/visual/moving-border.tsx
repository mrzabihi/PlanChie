import type { ReactNode } from "react";
import styles from "./visual.module.css";

/**
 * MovingBorder — a pill whose border is a slowly rotating conic gradient
 * (Aceternity "Moving Border" pattern). Decorative; the inner content sits on a
 * solid surface for contrast. Reduced motion freezes the rotation.
 */
export function MovingBorder({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={`${styles.movingBorder} ${className}`.trim()}>
      <span>{children}</span>
    </span>
  );
}
