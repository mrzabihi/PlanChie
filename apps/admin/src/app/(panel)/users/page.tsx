import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { EmptyState, Notice } from "@/components/ui/states";
import { UsersClient, type AdminUserRow } from "./users-client";

export const metadata = { title: "کاربران" };
export const dynamic = "force-dynamic";

interface UsersResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminUserRow[];
}

export default async function UsersPage() {
  const { permissions } = await requirePermission("admin.user.read");
  const canRename = permissions.has("admin.user.rename");
  const canSuspend = permissions.has("admin.user.suspend");
  const result = await bridgeGet<UsersResponse>("/api/internal/admin/users");

  if (!result.ok) {
    return (
      <>
        <PageHeader title="کاربران" description="فهرست حساب‌های پلتفرم" />
        <Notice tone="warn">{result.message_fa}</Notice>
      </>
    );
  }

  const { rows } = result.data;

  return (
    <>
      <PageHeader
        title="کاربران"
        description={`${rows.length.toLocaleString("fa-IR")} حساب ثبت‌شده؛ اطلاعات حساس (هش تلفن، ایمیل کامل) نمایش داده نمی‌شود`}
        actions={<ExportMenu resource="users" />}
      />

      {rows.length === 0 ? (
        <EmptyState
          title="کاربری ثبت نشده"
          description="با ورود اولین کاربر به پلتفرم، این فهرست پر می‌شود"
        />
      ) : (
        <UsersClient rows={rows} canRename={canRename} canSuspend={canSuspend} />
      )}
    </>
  );
}
