import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { EmptyState, Notice } from "@/components/ui/states";
import { GroupsClient, type AdminGroupRow } from "./groups-client";
import { GroupsHeaderActions } from "./groups-header-actions";

export const metadata = { title: "گروه‌ها" };
export const dynamic = "force-dynamic";

interface GroupsResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminGroupRow[];
}

export default async function GroupsPage() {
  const { permissions } = await requirePermission("admin.plan.read");
  const canManage = permissions.has("admin.group.manage");
  const result = await bridgeGet<GroupsResponse>("/api/internal/admin/groups");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="گروه‌ها" description="فهرست گروه‌های پلتفرم" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { rows } = result.data;

  return (
    <>
      <PageHeader
        title="گروه‌ها"
        description={`${rows.length.toLocaleString("fa-IR")} گروه ثبت‌شده`}
        actions={
          <>
            <GroupsHeaderActions canManage={canManage} />
            <ExportMenu resource="groups" />
          </>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          title="گروهی ثبت نشده"
          description="با ساخت اولین گروه، این فهرست پر می‌شود"
          action={<GroupsHeaderActions canManage={canManage} variant="empty" />}
        />
      ) : (
        <GroupsClient rows={rows} />
      )}
    </>
  );
}
