import { redirect } from "next/navigation";
import { effectivePermissions } from "@planchie/core/admin";
import { getCurrentAdmin } from "@/lib/admin/session";
import { AppShell } from "@/components/shell/app-shell";
import { buildSidebarGroups } from "@/lib/admin/sidebar-groups";
import { bridgeGet } from "@/lib/admin/bridge";

/**
 * Panel layout — the authenticated shell for every admin module page.
 *
 * Resolves the admin principal, computes the permission set from their roles,
 * and renders the right-sided RTL sidebar (filtered to permitted items) plus
 * the global header. Unauthenticated → /login; forced setup → /setup.
 *
 * Sidebar badges are real: they come from the same overview snapshot the
 * dashboard uses (pending review plans, open support tickets). If the bridge
 * is unavailable the badges are simply omitted — never a fabricated number.
 *
 * Hiding a nav item is NOT the security boundary — each page and each API
 * re-checks the permission server-side. This only keeps the UI honest.
 */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const principal = await getCurrentAdmin();
  if (!principal) redirect("/login");
  if (principal.mustChangePassword) redirect("/setup");

  const permissions = effectivePermissions(principal.roles, principal.permissionOverrides);

  // Real counter for the sidebar. A failed bridge yields no badge, not a zero.
  const overview = await bridgeGet<{ kpis: { pendingReviewPlans: number } }>(
    "/api/internal/admin/overview",
  );

  const badges: Record<string, number> = {};
  if (overview.ok && overview.data.kpis.pendingReviewPlans > 0) {
    badges.pendingReview = overview.data.kpis.pendingReviewPlans;
  }

  const groups = buildSidebarGroups(permissions, badges);

  return (
    <AppShell groups={groups} username={principal.username} roles={principal.roles}>
      {children}
    </AppShell>
  );
}
