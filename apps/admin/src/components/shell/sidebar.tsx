"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SidebarGroup } from "@/lib/admin/sidebar-groups";

/**
 * Right-sided RTL admin sidebar.
 *
 * Enterprise navigation for a large information architecture:
 *   • permission-filtered groups (the server passes only permitted items),
 *   • collapsible groups whose open/closed state persists per admin,
 *   • a search box that filters items by label across all groups,
 *   • an independent scroll container (`min-height: 0` + `overscroll-behavior:
 *     contain`) so a wheel over the rail never scrolls the page behind it,
 *   • a real active state derived from the pathname.
 *
 * On tablet/mobile the sidebar becomes a drawer toggled by the topbar button.
 * Hiding an item is never the security boundary — each page and API re-checks
 * the permission server-side.
 */

const COLLAPSE_KEY = "planchie.admin.sidebar.collapsed";

export function Sidebar({
  groups,
  open,
  onClose,
}: {
  groups: SidebarGroup[];
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const hydrated = useRef(false);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  // Restore the persisted collapse state once, after mount (SSR-safe).
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    try {
      const raw = window.localStorage.getItem(COLLAPSE_KEY);
      if (raw) setCollapsed(JSON.parse(raw) as Record<string, boolean>);
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  const toggleGroup = (label: string) => {
    setCollapsed((c) => {
      const next = { ...c, [label]: !c[label] };
      try {
        window.localStorage.setItem(COLLAPSE_KEY, JSON.stringify(next));
      } catch {
        /* storage may be unavailable */
      }
      return next;
    });
  };

  // Filter by the search query. A non-empty query force-expands every group
  // that still has a match so results are never hidden behind a collapsed
  // group.
  const q = query.trim();
  const filtered = useMemo(() => {
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter((i) => i.label.includes(q)),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, q]);

  const searching = q.length > 0;

  return (
    <>
      {open && <div className="sidebar-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar${open ? " sidebar--open" : ""}`} aria-label="ناوبری پنل ادمین">
        <div className="sidebar__brand">
          <div className="sidebar__brand-mark" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark.png" alt="" width={26} height={26} />
          </div>
          <div className="sidebar__brand-text">
            <strong>پلن‌چیه؟</strong>
            <span>مرکز کنترل</span>
          </div>
        </div>

        <div className="sidebar__search">
          <label htmlFor="admin-nav-search" className="sr-only">
            جست‌وجوی بخش‌ها
          </label>
          <input
            id="admin-nav-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجوی بخش‌ها…"
            autoComplete="off"
          />
        </div>

        <nav className="sidebar__nav" aria-label="بخش‌های پنل">
          {filtered.length === 0 && (
            <p className="sidebar__empty">بخشی با این نام پیدا نشد</p>
          )}
          {filtered.map((group) => {
            const isCollapsed = !searching && (collapsed[group.label] ?? false);
            return (
              <div className="nav-group" key={group.label}>
                <button
                  type="button"
                  className="nav-group__label"
                  onClick={() => toggleGroup(group.label)}
                  aria-expanded={!isCollapsed}
                  disabled={searching}
                >
                  <span>{group.label}</span>
                  {!searching && (
                    <span className="nav-group__chevron" aria-hidden="true">
                      {isCollapsed ? "▾" : "▴"}
                    </span>
                  )}
                </button>
                {!isCollapsed &&
                  group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`nav-item${isActive(item.href) ? " nav-item--active" : ""}`}
                      onClick={onClose}
                      aria-current={isActive(item.href) ? "page" : undefined}
                    >
                      <span>{item.label}</span>
                      {typeof item.badge === "number" && item.badge > 0 && (
                        <span className="nav-item__badge">{item.badge}</span>
                      )}
                    </Link>
                  ))}
              </div>
            );
          })}
        </nav>

        <div className="sidebar__footer">
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="btn btn-ghost btn-sm btn-block">
              خروج از پنل
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
