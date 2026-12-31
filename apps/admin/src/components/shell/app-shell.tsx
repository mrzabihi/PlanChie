"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Sidebar } from "./sidebar";
import type { SidebarGroup } from "@/lib/admin/sidebar-groups";
import { Topbar } from "./topbar";

/**
 * Client shell wrapper: owns the mobile drawer open/close state and composes
 * the right sidebar + topbar around the page content. The server layout passes
 * the already-permission-filtered groups and the admin identity.
 *
 * When the mobile drawer closes (backdrop, Escape, or a nav link) focus returns
 * to the toggle button that opened it, so keyboard users never lose their place.
 */
export function AppShell({
  groups,
  username,
  roles,
  children,
}: {
  groups: SidebarGroup[];
  username: string;
  roles: string[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  function closeDrawer() {
    setOpen(false);
    toggleRef.current?.focus();
  }

  // Escape closes the mobile drawer and returns focus to the toggle.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="app-shell">
      <Sidebar groups={groups} open={open} onClose={closeDrawer} />
      <div className="main">
        <Topbar
          username={username}
          roles={roles}
          toggleRef={toggleRef}
          onToggleSidebar={() => setOpen((o) => !o)}
        />
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
