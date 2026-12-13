"use client";

import { useRef, type ReactNode } from "react";
import styles from "./visual.module.css";

/**
 * GlareCard — a card with a pointer-tracked sheen (Aceternity "Glare Card"
 * pattern). The sheen follows the pointer on hover-capable devices only; on
 * touch it stays a complete, static card. Reduced motion removes the transition.
 */
export function GlareCard({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "article" | "li";
}) {
  const ref = useRef<HTMLElement | null>(null);

  function onMove(e: React.PointerEvent) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--glare-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--glare-y", `${e.clientY - rect.top}px`);
  }

  return (
    // @ts-expect-error — dynamic tag with a shared ref type is safe here.
    <Tag ref={ref} className={`${styles.glare} ${className}`.trim()} onPointerMove={onMove}>
      {children}
    </Tag>
  );
}
