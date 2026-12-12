"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { AppLink } from "./app-link";

/**
 * Landing header — a floating, sticky, RTL marketing navbar.
 *
 * Layout (RTL): brand on the right, the journey links in the centre, and the
 * auth actions on the left. It is public chrome: no session state, no app nav.
 *
 * Scroll behaviour: at the top the bar floats with generous height; once the
 * page scrolls it compacts (smaller height, stronger surface) without moving
 * the layout — the change is driven by an IntersectionObserver sentinel, not a
 * scroll listener, so it costs nothing per frame and never fights Lenis.
 *
 * Internal links stay on the landing site; «ورود» and «شروع» go to the app
 * surface in a new tab (see <AppLink />). Below 768px the links collapse into
 * a touch-friendly glass menu.
 */

const LINKS = [
  { href: "/magazine", label: "مجله" },
  { href: "/#worlds", label: "جهان‌ها" },
  { href: "/#plan", label: "چطور کار می‌کند" },
  { href: "/#faq", label: "پرسش‌ها" },
];

export function MarketingHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Compact-on-scroll via a sentinel element at the very top of the page.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setScrolled(!entry.isIntersecting);
      },
      { rootMargin: "-8px 0px 0px 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Close the mobile panel on route change.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panelRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onClick);
    };
  }, [open]);

  const isActive = (href: string) => {
    if (href.startsWith("/#")) return false;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" className="site-header__sentinel" />
      <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
        <nav className="container site-header__inner" aria-label="ناوبری لندینگ">
          <div className="brand">
            <Link href="/" className="brand__home" aria-label="پلن‌چیه؟ خانه">
              <Image
                src="/brand/logo-mark.png"
                alt=""
                width={22}
                height={36}
                className="brand__mark"
                priority
              />
              <Image
                src="/brand/logo-mark-night.png"
                alt=""
                width={22}
                height={36}
                className="brand__mark brand__mark--night"
              />
            </Link>
            <span className="brand__name">پلن‌چیه؟</span>
          </div>

          <div className="site-header__links">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`nav-link${isActive(l.href) ? " is-active" : ""}`}
                aria-current={isActive(l.href) ? "page" : undefined}
              >
                {l.label}
              </Link>
            ))}
          </div>

          <div className="site-header__actions">
            <ThemeToggle />
            <AppLink path="/auth" className="btn btn--sm btn--ghost" showExternalHint={false}>
              ورود
            </AppLink>
            <AppLink path="/home" className="btn btn--sm" showExternalHint={false}>
              شروع
            </AppLink>
            <button
              ref={btnRef}
              type="button"
              className="site-header__menu-btn"
              aria-expanded={open}
              aria-controls="lp-mobile-menu"
              aria-label={open ? "بستن منو" : "باز کردن منو"}
              onClick={() => setOpen((v) => !v)}
            >
              <span className={`burger${open ? " is-open" : ""}`} aria-hidden="true">
                <span />
                <span />
              </span>
            </button>
          </div>
        </nav>

        <div
          ref={panelRef}
          id="lp-mobile-menu"
          className={`site-header__panel${open ? " is-open" : ""}`}
          hidden={!open}
        >
          <div className="container site-header__panel-inner">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="site-header__panel-link"
                onClick={() => setOpen(false)}
              >
                {l.label}
              </Link>
            ))}
            <div className="site-header__panel-actions">
              <AppLink path="/auth" className="btn btn--block btn--ghost" showExternalHint={false}>
                ورود
              </AppLink>
              <AppLink path="/home" className="btn btn--block" showExternalHint={false}>
                شروع
              </AppLink>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
