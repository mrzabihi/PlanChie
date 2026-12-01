"use client";

import { useEffect, useRef } from "react";

/**
 * Scroll-reveal wrapper. Adds `.is-visible` when the element enters the viewport.
 * The CSS (`.reveal`) handles the transition and the reduced-motion override.
 * `as` lets callers keep semantic markup (section, li, article…).
 */
export function Reveal({
  children,
  as: Tag = "div",
  className = "",
  delay = 0,
  once = true,
  id,
}: {
  children: React.ReactNode;
  as?: keyof React.JSX.IntrinsicElements;
  className?: string;
  /** Stagger delay in ms. */
  delay?: number;
  once?: boolean;
  /** Optional element id (e.g. for aria-labelledby targets). */
  id?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Respect reduced motion: show immediately, skip the observer.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("is-visible");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.classList.add("is-visible");
            if (once) observer.unobserve(el);
          } else if (!once) {
            el.classList.remove("is-visible");
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [once]);

  const style = delay ? ({ transitionDelay: `${delay}ms` } as React.CSSProperties) : undefined;

  return (
    // @ts-expect-error — dynamic tag with a shared ref type is safe here.
    <Tag ref={ref} id={id} className={`reveal ${className}`.trim()} style={style}>
      {children}
    </Tag>
  );
}
