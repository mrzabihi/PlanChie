import { requirePermission } from "@/lib/admin/guard";
import { bridgeGet } from "@/lib/admin/bridge";
import { PageHeader } from "@/components/ui/page-header";
import { ExportMenu } from "@/components/ui/export-menu";
import { EmptyState, Notice } from "@/components/ui/states";
import { applyListQuery, parseListQuery } from "@/lib/admin/list-query";
import { UsersClient } from "./users-client";
import { UsersHeaderActions } from "./users-header-actions";
import { USERS_LIST_SPEC, USERS_QUERY_SPEC, type AdminUserRow } from "./users-list";

export const metadata = { title: "کاربران" };
export const dynamic = "force-dynamic";

interface UsersResponse {
  asOf: string;
  devMode: boolean;
  rows: AdminUserRow[];
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { permissions } = await requirePermission("admin.user.read");
  const canRename = permissions.has("admin.user.rename");
  const canSuspend = permissions.has("admin.user.suspend");
  const canCreate = permissions.has("admin.user.create");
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
  const query = parseListQuery(await searchParams, USERS_QUERY_SPEC);
  const list = applyListQuery(rows, query, USERS_LIST_SPEC);

  return (
    <>
      <PageHeader
        title="کاربران"
        description={`${rows.length.toLocaleString("fa-IR")} حساب ثبت‌شده؛ اطلاعات حساس (هش تلفن، ایمیل کامل) نمایش داده نمی‌شود`}
        actions={
          <>
            <UsersHeaderActions canCreate={canCreate} />
            <ExportMenu resource="users" />
          </>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          title="کاربری ثبت نشده"
          description="با ورود اولین کاربر به پلتفرم، این فهرست پر می‌شود"
          action={<UsersHeaderActions canCreate={canCreate} variant="empty" />}
        />
      ) : (
        <UsersClient
          query={query}
          result={list}
          canRename={canRename}
          canSuspend={canSuspend}
        />
      )}
    </>
  );
}
