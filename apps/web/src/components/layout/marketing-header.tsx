"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { AppLink } from "./app-link";

const LINKS = [
  { href: "/magazine", label: "مجله" },
  { href: "/#worlds", label: "جهان‌ها" },
  { href: "/#plan", label: "چطور کار می‌کند" },
  { href: "/#faq", label: "پرسش‌ها" },
];

/**
 * Landing header. Public marketing chrome — no session state, no app nav.
 * Internal links stay on the landing site; "ورود" and "شروع" go to the app
 * surface in a new tab (see <AppLink />). Below 768px the links collapse into
 * a touch-friendly glass menu.
 */
export function MarketingHeader() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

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

  return (
    <header className="site-header">
      <nav className="container site-header__inner" aria-label="ناوبری لندینگ">
        <Link href="/" className="brand" aria-label="پلن‌چیه؟ — خانه">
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
          <span className="brand__name">پلن‌چیه؟</span>
        </Link>

        <div className="site-header__links">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="nav-link">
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
  );
}
