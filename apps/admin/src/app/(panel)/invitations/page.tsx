import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Notice } from "@/components/ui/states";

export const metadata = { title: "دعوت‌نامه‌ها" };
export const dynamic = "force-dynamic";

interface InviteAdminRow {
  id: string;
  planId: string;
  title: string;
  status: "active" | "cancelled";
  locked: boolean;
  maxUses: number | null;
  usesCount: number;
  activeGrants: number;
  createdBy: string;
  createdAt: number;
  expiresAt: number | null;
}

interface InviteAdminSnapshot {
  asOf: string;
  totalInvites: number;
  activeInvites: number;
  rows: InviteAdminRow[];
}

interface GrantAdminSnapshot {
  asOf: string;
  totalGrants: number;
  activeGrants: number;
  rows: Array<{ inviteId: string; revoked: boolean; expired: boolean; createdAt: number }>;
}

interface InvitationsResponse {
  invites: InviteAdminSnapshot;
  grants: GrantAdminSnapshot;
}

export default async function InvitationsPage() {
  await requirePermission("admin.plan.read");
  const result = await bridgeGet<InvitationsResponse>("/api/internal/admin/invitations");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="دعوت‌نامه‌ها" description="دفتر دعوت‌نامه‌ها و دسترسی‌ها." />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { invites, grants } = result.data;

  return (
    <>
      <PageHeader
        title="دعوت‌نامه‌ها"
        description={`${invites.totalInvites.toLocaleString("fa-IR")} دعوت‌نامه (${invites.activeInvites.toLocaleString("fa-IR")} فعال) — ${grants.activeGrants.toLocaleString("fa-IR")} دسترسی فعال.`}
        actions={<ExportMenu resource="invitations" />}
      />

      {invites.rows.length === 0 ? (
        <EmptyState
          title="دعوت‌نامه‌ای ثبت نشده"
          description="با ساخت اولین دعوت‌نامه، این دفتر پر می‌شود."
        />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>عنوان</th>
                <th>وضعیت</th>
                <th>قفل</th>
                <th>استفاده</th>
                <th>دسترسی فعال</th>
                <th>انقضا</th>
                <th>تاریخ ساخت</th>
              </tr>
            </thead>
            <tbody>
              {invites.rows.map((inv) => (
                <tr key={inv.id}>
                  <td>{inv.title}</td>
                  <td>
                    <Badge tone={inv.status === "active" ? "ok" : "danger"}>
                      {inv.status === "active" ? "فعال" : "لغوشده"}
                    </Badge>
                  </td>
                  <td>
                    <Badge tone={inv.locked ? "warn" : "neutral"}>
                      {inv.locked ? "با رمز" : "باز"}
                    </Badge>
                  </td>
                  <td className="num">
                    {inv.usesCount.toLocaleString("fa-IR")}
                    {inv.maxUses !== null ? ` / ${inv.maxUses.toLocaleString("fa-IR")}` : ""}
                  </td>
                  <td className="num">{inv.activeGrants.toLocaleString("fa-IR")}</td>
                  <td className="num">
                    {inv.expiresAt ? (
                      new Date(inv.expiresAt).toLocaleDateString("fa-IR", {
                        calendar: "persian",
                        month: "short",
                        day: "numeric",
                      })
                    ) : (
                      <span className="muted">ندارد</span>
                    )}
                  </td>
                  <td className="num">
                    {new Date(inv.createdAt).toLocaleDateString("fa-IR", {
                      calendar: "persian",
                      month: "short",
                      day: "numeric",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
