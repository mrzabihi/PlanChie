"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./visual.module.css";

/**
 * TextReveal — a headline whose words fade up in sequence (Aceternity "Text
 * Generate / Reveal" pattern). The full text is always in the DOM (screen
 * readers read it whole); only opacity/transform animate. Reduced motion shows
 * it immediately.
 */
export function TextReveal({
  text,
  as: Tag = "span",
  className = "",
  stagger = 45,
}: {
  text: string;
  as?: "span" | "h1" | "h2" | "h3" | "p";
  className?: string;
  /** Per-word delay in ms. */
  stagger?: number;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);
  const Tagged = Tag as React.ElementType;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.unobserve(el);
          }
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const words = text.split(" ");

  return (
    <Tagged
      ref={ref}
      className={`${styles.textReveal} ${visible ? styles.isVisible : ""} ${className}`.trim()}
    >
      {words.map((word, i) => (
        <span key={`${word}-${i}`}>
          <span
            className={styles.textRevealWord}
            style={{ transitionDelay: `${i * stagger}ms` }}
          >
            {word}
          </span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </Tagged>
  );
}
