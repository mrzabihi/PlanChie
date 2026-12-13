"use client";

import { useRef, type ReactNode } from "react";
import styles from "./visual.module.css";

/**
 * MagneticButton — a button that leans slightly toward the pointer (Aceternity
 * "Magnetic Button" pattern). The offset is small (≤6px) and only on
 * hover-capable devices; touch and reduced-motion get a normal button.
 */
export function MagneticButton({
  children,
  className = "",
  strength = 6,
  onClick,
  type = "button",
  disabled,
  "aria-label": ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  /** Max pointer offset in px. */
  strength?: number;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);

  function onMove(e: React.PointerEvent) {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    el.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`;
  }

  function reset() {
    const el = ref.current;
    if (el) el.style.transform = "";
  }

  return (
    <button
      ref={ref}
      type={type}
      className={`${styles.magnetic} ${className}`.trim()}
      onPointerMove={onMove}
      onPointerLeave={reset}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}
