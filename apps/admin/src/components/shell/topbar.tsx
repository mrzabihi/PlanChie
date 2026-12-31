"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";
import { findNavItem, segmentLabel } from "@/lib/admin/nav";

/**
 * Global header: sidebar toggle (mobile), breadcrumbs, environment badge,
 * admin identity + a real account menu.
 *
 * Breadcrumbs are derived from the real pathname and the nav registry — never
 * hardcoded per page. The current page is marked `aria-current="page"` and is
 * not a link; ancestors are real links.
 *
 * The identity menu is keyboard-accessible: Escape closes it and returns focus
 * to the trigger, and a pointer-down outside closes it.
 */
export function Topbar({
  username,
  roles,
  onToggleSidebar,
  toggleRef,
}: {
  username: string;
  roles: string[];
  onToggleSidebar: () => void;
  toggleRef?: RefObject<HTMLButtonElement | null>;
}) {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);
  const current = findNavItem(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const roleLabel: Record<string, string> = {
    super_admin: "مدیر ارشد",
    finance_officer: "افسر مالی",
    content_editor: "سردبیر محتوا",
    support_agent: "پشتیبان",
    viewer: "بازدیدکننده",
  };

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen]);

  const crumbs: Array<{ label: string; href?: string }> = [{ label: "مرکز کنترل", href: "/dashboard" }];
  if (segments.length > 0 && segments[0] !== "dashboard") {
    crumbs.push({ label: current?.label ?? segmentLabel(segments[0] ?? "") });
  }
  if (segments.length > 1) {
    crumbs.push({ label: segmentLabel(segments[1] ?? "") });
  }

  return (
    <header className="topbar">
      <button
        ref={toggleRef}
        type="button"
        className="sidebar-toggle"
        onClick={onToggleSidebar}
        aria-label="باز و بسته کردن منو"
      >
        ☰
      </button>

      <nav className="breadcrumbs" aria-label="مسیر صفحه">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <span key={`${c.label}-${i}`} className="breadcrumbs__item">
              {i > 0 && (
                <span className="breadcrumbs__sep" aria-hidden="true">
                  /
                </span>
              )}
              {c.href && !last ? (
                <Link href={c.href}>{c.label}</Link>
              ) : (
                <span aria-current={last ? "page" : undefined}>{c.label}</span>
              )}
            </span>
          );
        })}
      </nav>

      <div className="topbar__spacer" />

      <span className="topbar__env" title="محیط اجرا">
        توسعه
      </span>

      <div className="topbar__identity" ref={menuRef}>
        <button
          ref={triggerRef}
          type="button"
          className="topbar__identity-btn"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span className="topbar__avatar" aria-hidden="true">
            {username.slice(0, 1).toUpperCase()}
          </span>
          <span className="topbar__who">
            <strong>{username}</strong>
            <span>{roles.map((r) => roleLabel[r] ?? r).join(" · ")}</span>
          </span>
        </button>

        {menuOpen && (
          <div className="topbar__menu" role="menu">
            <Link href="/settings/security" role="menuitem" className="topbar__menu-item">
              امنیت حساب
            </Link>
            <Link href="/staff" role="menuitem" className="topbar__menu-item">
              کارکنان و نقش‌ها
            </Link>
            <form action="/api/auth/logout" method="post">
              <button type="submit" role="menuitem" className="topbar__menu-item topbar__menu-item--danger">
                خروج از پنل
              </button>
            </form>
          </div>
        )}
      </div>
    </header>
  );
}
