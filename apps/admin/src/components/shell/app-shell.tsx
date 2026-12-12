"use client";

import { useState, type ReactNode } from "react";
import { Sidebar } from "./sidebar";
import type { SidebarGroup } from "@/lib/admin/sidebar-groups";
import { Topbar } from "./topbar";

/**
 * Client shell wrapper: owns the mobile drawer open/close state and composes
 * the right sidebar + topbar around the page content. The server layout passes
 * the already-permission-filtered groups and the admin identity.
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

  return (
    <div className="app-shell">
      <Sidebar groups={groups} open={open} onClose={() => setOpen(false)} />
      <div className="main">
        <Topbar username={username} roles={roles} onToggleSidebar={() => setOpen((o) => !o)} />
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
