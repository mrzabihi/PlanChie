"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavItem {
  href: string;
  label: string;
  icon: string;
  /** Match nested routes too (e.g. /plans/new under /plans). */
  match?: string;
}

const ITEMS: NavItem[] = [
  { href: "/home", label: "خانه", icon: "⌂" },
  { href: "/discover", label: "کشف", icon: "◎" },
  { href: "/plans/new", label: "ساخت", icon: "＋" },
  { href: "/plans", label: "پلن‌ها", icon: "▤", match: "/plans" },
  { href: "/profile", label: "پروفایل", icon: "◍" },
];

/**
 * Mobile bottom navigation. Hidden on desktop (see .bottom-nav media query).
 * Uses env(safe-area-inset-bottom) so it clears the iOS home indicator.
 */
export function BottomNav() {
  const pathname = usePathname();

  const isActive = (item: NavItem) => {
    if (item.href === "/") return pathname === "/";
    const base = item.match ?? item.href;
    return pathname === base || pathname.startsWith(`${base}/`);
  };

  return (
    <nav className="bottom-nav" aria-label="ناوبری پایین">
      {ITEMS.map((item) => {
        const active = isActive(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`bottom-nav__item${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <span className="bottom-nav__icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="bottom-nav__label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
