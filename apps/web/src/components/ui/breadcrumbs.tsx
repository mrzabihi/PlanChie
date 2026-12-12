"use client";

import { useState } from "react";
import Link from "next/link";
import type { BreadcrumbItem } from "@/lib/breadcrumbs";
import styles from "./breadcrumbs.module.css";

/**
 * Breadcrumbs (brief §10) — data-driven list with an accessible collapse for
 * deep paths. On narrow screens, paths longer than two levels collapse the
 * middle behind a «…» button that reveals the full path (and is always
 * available as a tooltip).
 */
export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  const collapse = items.length > 2 && !expanded;

  return (
    <nav aria-label="مسیر صفحه" className={styles.crumbs}>
      <ol className={styles.list}>
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          const hidden = collapse && i > 0 && !isLast;

          if (hidden) {
            return i === 1 ? (
              <li key="crumbs-more" className={styles.item}>
                <button
                  type="button"
                  className={styles.more}
                  onClick={() => setExpanded(true)}
                  aria-label="نمایش مسیر کامل"
                  title={items.map((x) => x.label).join(" / ")}
                >
                  …
                </button>
              </li>
            ) : null;
          }

          return (
            <li key={i} className={styles.item} aria-current={isLast ? "page" : undefined}>
              {i > 0 && (
                <span className={styles.sep} aria-hidden="true">
                  /
                </span>
              )}
              {isLast || !item.href ? (
                <span className={styles.current}>{item.label}</span>
              ) : (
                <Link href={item.href} className={styles.link}>
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
