import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { EmptyState, Notice } from "@/components/ui/states";
import { InvitationsClient, type InviteAdminRow } from "./invitations-client";
import { InvitationsHeaderActions } from "./invitations-header-actions";

export const metadata = { title: "دعوت‌نامه‌ها" };
export const dynamic = "force-dynamic";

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
  const { permissions } = await requirePermission("admin.plan.read");
  const canManage = permissions.has("admin.invite.manage");
  const result = await bridgeGet<InvitationsResponse>("/api/internal/admin/invitations");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="دعوت‌نامه‌ها" description="دفتر دعوت‌نامه‌ها و دسترسی‌ها" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { invites, grants } = result.data;

  return (
    <>
      <PageHeader
        title="دعوت‌نامه‌ها"
        description={`${invites.totalInvites.toLocaleString("fa-IR")} دعوت‌نامه (${invites.activeInvites.toLocaleString("fa-IR")} فعال) · ${grants.activeGrants.toLocaleString("fa-IR")} دسترسی فعال`}
        actions={
          <>
            <InvitationsHeaderActions canManage={canManage} />
            <ExportMenu resource="invitations" />
          </>
        }
      />

      {invites.rows.length === 0 ? (
        <EmptyState
          title="دعوت‌نامه‌ای ثبت نشده"
          description="با ساخت اولین دعوت‌نامه، این دفتر پر می‌شود"
          action={<InvitationsHeaderActions canManage={canManage} variant="empty" />}
        />
      ) : (
        <InvitationsClient rows={invites.rows} />
      )}
    </>
  );
}
