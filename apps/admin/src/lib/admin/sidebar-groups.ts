import { NAV_GROUPS } from "./nav";

/**
 * Build the permitted sidebar groups from an admin's permission set.
 *
 * Server-safe (no "use client"): the panel layout calls this on the server and
 * passes the plain result to the client shell. Keeping it out of the client
 * component avoids the "cannot call a client function from the server" error.
 */
export interface SidebarGroup {
  label: string;
  items: Array<{ href: string; label: string; badge?: number }>;
}

export function buildSidebarGroups(
  permissions: ReadonlySet<string>,
  badges: Record<string, number> = {},
): SidebarGroup[] {
  return NAV_GROUPS.map((group) => ({
    label: group.label,
    items: group.items
      .filter((item) => !item.permission || permissions.has(item.permission))
      .map((item) => ({
        href: item.href,
        label: item.label,
        badge: item.badgeKey ? badges[item.badgeKey] : undefined,
      })),
  })).filter((group) => group.items.length > 0);
}
